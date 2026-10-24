// app/api/quiz/route.ts

import { anthropic } from "@ai-sdk/anthropic";
import { generateText, stepCountIs } from "ai";
import { quizTools } from "./tools";

import { getVariant, isPrismAssessmentSlug } from "@/lib/quiz/variants";
import { buildSubmissionSchema } from "@/lib/quiz/schema";
import { upsertQuizSubmission, getQuizSubmission } from "@/server/quizSubmissions";
import { saveQuizResult, getQuizResult } from "@/server/quizResults";
import {
  upsertBestLifeSubmission,
  getBestLifeSubmission,
} from "@/server/bestLifeSubmissions";
import {
  saveBestLifeResult,
  getBestLifeResult,
} from "@/server/bestLifeResults";
import type { QuizAnswers, QuizSubmissionRecord } from "@/lib/quiz/types";
import { buildQuizPrompt } from "./systemPrompt";
import { requestRateLimiter, extractIp } from "../agent/lib/rateLimit";
import { CacheManager } from "../agent/lib/cacheManager";

// Storage resolver — the prism-assessment pillar has its own fully-isolated
// namespace; all other variants share the standard quiz storage.
//
// `isPrismAssessmentSlug` resolves aliases, so a retry carrying a pre-rename
// slug (stored record.variant may say "best-life-harbor" or "best-life-care")
// routes to the same bestlife-* storage its submission was written to.

interface UpsertArgs {
  variant: string;
  name: string;
  email?: string;
  source?: string;
  answers: QuizAnswers;
}

interface QuizStorage {
  upsert: (args: UpsertArgs) => Promise<QuizSubmissionRecord>;
  getSubmission: (id: string) => Promise<QuizSubmissionRecord | null>;
  getResult: (id: string) => Promise<{ report: string } | null>;
  saveResult: (args: { id: string; report: string }) => Promise<unknown>;
}

function getStorage(variant: string): QuizStorage {
  if (isPrismAssessmentSlug(variant)) {
    return {
      upsert: ({ name, email, source, answers }) =>
        upsertBestLifeSubmission({ name, email, source, answers }),
      getSubmission: getBestLifeSubmission,
      getResult: getBestLifeResult,
      saveResult: saveBestLifeResult,
    };
  }
  return {
    upsert: upsertQuizSubmission,
    getSubmission: getQuizSubmission,
    getResult: getQuizResult,
    saveResult: saveQuizResult,
  };
}

// 120 seconds — tool calls (evidence retrieval) add latency
export const maxDuration = 120;

// Three-tier prompt caching: tools, system prompt, conversation history
const cacheManager = new CacheManager();
const cachedTools = cacheManager.prepareCachedTools(quizTools);

// Opus 4.6 pricing (per token)
// Sonnet 5.5 per-token prices (cache write 1.25x input, read 0.1x)
const PRICE_INPUT = 2 / 1_000_000;
const PRICE_WRITE = 2.5 / 1_000_000;
const PRICE_READ = 0.2 / 1_000_000;
const PRICE_OUTPUT = 10 / 1_000_000;

export async function POST(req: Request) {
  // Rate limiting
  const ip = extractIp(req);
  const rateCheck = requestRateLimiter.check(ip);
  if (!rateCheck.allowed) {
    console.log(
      `[Quiz] Rate limited: ${ip} (retry after ${rateCheck.retryAfterSeconds}s)`
    );
    return new Response(
      JSON.stringify({
        error: "Too many requests. Please try again shortly.",
      }),
      {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": String(rateCheck.retryAfterSeconds ?? 60),
        },
      }
    );
  }

  let recordId: string | undefined;

  // Parse request body
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON payload" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Check for retry case (submissionId provided)
  const existingSubmissionId =
    typeof body.submissionId === "string" ? body.submissionId : undefined;

  // Variant must be present in every payload (new or retry) so we can route
  // to the correct storage namespace before any reads.
  const variantSlug =
    typeof body.variant === "string" ? body.variant : undefined;
  if (!variantSlug) {
    return new Response(
      JSON.stringify({ error: "Missing variant field" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const storage = getStorage(variantSlug);

  try {
    let variant: string;
    let name: string;
    let email: string;
    let answers: Record<string, unknown>;

    if (existingSubmissionId) {
      // Retry case: fetch submission and result in parallel
      const [existing, existingResult] = await Promise.all([
        storage.getSubmission(existingSubmissionId),
        storage.getResult(existingSubmissionId),
      ]);

      if (!existing) {
        return new Response(
          JSON.stringify({ error: "Submission not found" }),
          { status: 404, headers: { "Content-Type": "application/json" } }
        );
      }

      // Check if result already exists (avoid re-generation)
      if (existingResult) {
        console.log(
          `[Quiz] Returning existing result for: ${existingSubmissionId}`
        );
        return new Response(
          JSON.stringify({
            id: existingSubmissionId,
            report: existingResult.report,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      // Use stored submission data for generation
      variant = existing.variant;
      name = existing.name;
      email = existing.email ?? "";
      answers = existing.answers;
      recordId = existingSubmissionId;
      console.log(
        `[Quiz] Retrying generation for existing submission: ${recordId}`
      );
    } else {
      // New submission: resolve variant config + validate
      const variantConfig = getVariant(variantSlug);
      if (!variantConfig) {
        return new Response(
          JSON.stringify({ error: `Unknown quiz variant: ${variantSlug}` }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }

      // Normalize the body's variant to the canonical slug before validation.
      // `getVariant` resolves slug aliases (e.g., "best-life-harbor" →
      // "prism-assessment"), but `z.literal(variant.slug)` only accepts the
      // canonical form. Without this, stale browser tabs loaded pre-rename
      // 400 on submit, losing the user's in-progress answers.
      body.variant = variantConfig.slug;

      // Validate against variant-specific schema
      const schema = buildSubmissionSchema(variantConfig);
      const parsed = schema.safeParse(body);

      if (!parsed.success) {
        return new Response(
          JSON.stringify({
            error: "Invalid submission",
            details: parsed.error.flatten(),
          }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }

      variant = parsed.data.variant;
      name = parsed.data.name;
      email = parsed.data.email ?? "";
      answers = parsed.data.answers;

      // Partner attribution — already normalized by the schema transform.
      // Read from parsed.data, never body: zod strips unknown keys, so
      // body.source would bypass normalization.
      const source = parsed.data.source;

      // Save new submission to the correct storage namespace
      const record = await storage.upsert({ variant, name, email, source, answers });
      recordId = record.id;

      // Log the record's source, not the request's. Only the partner-assessment
      // storage module persists attribution; the standard writer accepts the
      // field and drops it. Logging the input would assert a save that did not
      // happen for every standard variant.
      console.log(
        `[Quiz] New submission saved: ${recordId} (variant: ${variant}${record.source ? `, source: ${record.source}` : ""})`
      );
    }

    // Resolve variant config for prompt building
    const variantConfig = getVariant(variant);
    if (!variantConfig) {
      throw new Error(`Variant config not found for: ${variant}`);
    }

    // Build system prompt + user message
    const { system, userMessage } = await buildQuizPrompt(variantConfig, name, answers);

    // Generate report with evidence tools
    console.log(`[Quiz] Starting generation for: ${recordId} (variant: ${variant})`);
    const genStart = Date.now();

    // System prompt is stable per variant (knowledge files + instructions) — cache it
    const result = await generateText({
      model: anthropic("claude-sonnet-5-5"),
      messages: [
        {
          role: "system" as const,
          content: system,
          providerOptions: {
            anthropic: { cacheControl: { type: "ephemeral" as const } },
          },
        },
        { role: "user" as const, content: userMessage },
      ],
      tools: cachedTools,
      stopWhen: stepCountIs(10),
      prepareStep: ({ messages: stepMessages }) => ({
        messages: cacheManager.applyHistoryCacheBreakpoint(stepMessages),
      }),
      providerOptions: {
        anthropic: {
          thinking: { type: "adaptive" },
          // At low, Sonnet 5.5 skips the evidence searches the prompt requires
          effort: "medium",
          fallbacks: "default",
          contextManagement: {
            edits: [
              {
                type: "clear_thinking_20251015",
                keep: "all",
              },
            ],
          },
        },
      },
    });

    // Log tool usage summary
    const genMs = Date.now() - genStart;
    const toolCounts: Record<string, number> = {};
    let totalToolTokens = 0;
    for (const step of result.steps) {
      for (const tc of step.toolCalls) {
        toolCounts[tc.toolName] = (toolCounts[tc.toolName] ?? 0) + 1;
      }
      for (const tr of step.toolResults) {
        totalToolTokens += Math.round(JSON.stringify(tr).length / 4);
      }
    }
    const toolSummary = Object.entries(toolCounts)
      .map(([name, count]) => `${count} ${name}`)
      .join(" + ");
    console.log(
      `[Quiz] Complete: ${recordId} · ${toolSummary || "no tools"} · ~${totalToolTokens} tok to agent · ${result.steps.length} steps`
    );
    console.log(
      `[Quiz] Tokens: in: ${result.usage.inputTokens} · out: ${result.usage.outputTokens} · ${(genMs / 1000).toFixed(1)}s`
    );

    // Cache & cost breakdown
    const d = result.usage.inputTokenDetails;
    const cacheRead = d.cacheReadTokens ?? 0;
    const cacheWrite = d.cacheWriteTokens ?? 0;
    const noCache = d.noCacheTokens ?? 0;
    const totalInput = result.usage.inputTokens ?? 0;
    const totalOutput = result.usage.outputTokens ?? 0;
    const hitRate =
      totalInput > 0 ? ((cacheRead / totalInput) * 100).toFixed(1) : "0.0";

    const costRead = cacheRead * PRICE_READ;
    const costWrite = cacheWrite * PRICE_WRITE;
    const costNoCache = noCache * PRICE_INPUT;
    const costOutput = totalOutput * PRICE_OUTPUT;
    const costTotal = costRead + costWrite + costNoCache + costOutput;
    const costBaseline =
      totalInput * PRICE_INPUT + totalOutput * PRICE_OUTPUT;
    const savings = costBaseline - costTotal;

    console.log(
      `[Quiz] Cache: read: ${cacheRead} · write: ${cacheWrite} · uncached: ${noCache} · hit: ${hitRate}%`
    );
    console.log(
      `[Quiz] Cost: in: $${(costRead + costWrite + costNoCache).toFixed(4)} · out: $${costOutput.toFixed(4)} · total: $${costTotal.toFixed(4)} · saved: $${savings.toFixed(4)}`
    );

    // Save result to the correct storage namespace
    await storage.saveResult({
      id: recordId!,
      report: result.text,
    });

    console.log(`[Quiz] Result saved for: ${recordId}`);

    // Return response
    return new Response(
      JSON.stringify({
        id: recordId,
        report: result.text,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("[Quiz] Generation failed:", error);

    const returnId = recordId ?? existingSubmissionId;

    return new Response(
      JSON.stringify({
        error:
          error instanceof Error
            ? error.message
            : "Unknown error during generation",
        ...(returnId && { submissionId: returnId }),
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}
