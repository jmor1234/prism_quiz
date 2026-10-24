// app/api/assessment/generate/route.ts

import { anthropic } from "@ai-sdk/anthropic";
import { generateText } from "ai";
import { buildAssessmentPrompt } from "./prompt";
import {
  saveAssessmentResult,
  getAssessmentResult,
} from "@/server/assessmentResults";
import { requestRateLimiter, extractIp } from "@/app/api/agent/lib/rateLimit";
import { z } from "zod";

export const maxDuration = 60;

// Opus 4.6 pricing (per token)
// Sonnet 5.5 per-token prices (cache write 1.25x input, read 0.1x)
const PRICE_INPUT = 2 / 1_000_000;
const PRICE_WRITE = 2.5 / 1_000_000;
const PRICE_READ = 0.2 / 1_000_000;
const PRICE_OUTPUT = 10 / 1_000_000;

const inputSchema = z.object({
  name: z.string().max(100).optional(),
  steps: z
    .array(
      z.object({
        question: z.string().max(500),
        selectedOptions: z.array(z.string()),
        freeText: z.string().max(2000),
      })
    )
    .min(1, "At least one intake step is required")
    .max(20),
  resultId: z.string().uuid().optional(),
});

export async function POST(req: Request) {
  // Rate limiting
  const ip = extractIp(req);
  const rateCheck = requestRateLimiter.check(ip);
  if (!rateCheck.allowed) {
    console.log(
      `[Assessment] Rate limited: ${ip} (retry after ${rateCheck.retryAfterSeconds}s)`
    );
    return new Response(
      JSON.stringify({ error: "Too many requests. Please try again shortly." }),
      {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": String(rateCheck.retryAfterSeconds ?? 60),
        },
      }
    );
  }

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

  // Validate input
  const parsed = inputSchema.safeParse(body);
  if (!parsed.success) {
    return new Response(
      JSON.stringify({
        error: "Invalid input",
        details: parsed.error.flatten(),
      }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const { name, steps, resultId } = parsed.data;

  let recordId: string | undefined;

  try {
    // Retry case: check for existing result
    if (resultId) {
      const existing = await getAssessmentResult(resultId);
      if (existing) {
        console.log(
          `[Assessment] Returning existing result for: ${resultId}`
        );
        return new Response(
          JSON.stringify({ id: resultId, report: existing.report }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
    }

    // Build prompt
    const { system, userMessage } = await buildAssessmentPrompt(name, steps);

    // Generate assessment (single-turn, no tools)
    recordId = resultId ?? crypto.randomUUID();
    console.log(`[Assessment] Starting generation: ${recordId}`);
    const genStart = Date.now();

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
      providerOptions: {
        anthropic: { thinking: { type: "between_tools" }, fallbacks: "default" },
      },
    });

    const genMs = Date.now() - genStart;
    console.log(
      `[Assessment] Complete: ${recordId} · ${(genMs / 1000).toFixed(1)}s`
    );
    console.log(
      `[Assessment] Tokens: in: ${result.usage.inputTokens} · out: ${result.usage.outputTokens}`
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
      `[Assessment] Cache: read: ${cacheRead} · write: ${cacheWrite} · uncached: ${noCache} · hit: ${hitRate}%`
    );
    console.log(
      `[Assessment] Cost: in: $${(costRead + costWrite + costNoCache).toFixed(4)} · out: $${costOutput.toFixed(4)} · total: $${costTotal.toFixed(4)} · saved: $${savings.toFixed(4)}`
    );

    // Save result
    await saveAssessmentResult({
      id: recordId,
      name: name ?? "",
      steps,
      report: result.text,
    });

    console.log(`[Assessment] Result saved: ${recordId}`);

    return new Response(
      JSON.stringify({ id: recordId, report: result.text }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("[Assessment] Generation failed:", error);
    return new Response(
      JSON.stringify({
        ...(recordId && { id: recordId }),
        error:
          error instanceof Error
            ? error.message
            : "Unknown error during generation",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
