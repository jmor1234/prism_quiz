// Re-runs the quiz generation for a saved submission without saving anything:
// npx tsx --env-file=.env.prod.local scripts/try-quiz-prompt.ts <submissionId> [effort]
// Prints the tools the model called and how many citations the assessment has.
import { anthropic } from "@ai-sdk/anthropic";
import { generateText, stepCountIs } from "ai";
import { getQuizSubmission } from "@/server/quizSubmissions";
import { getVariant } from "@/lib/quiz/variants";
import { buildQuizPrompt } from "@/app/api/quiz/systemPrompt";
import { quizTools } from "@/app/api/quiz/tools";

async function main() {
  const [id, effort = "medium"] = process.argv.slice(2);
  const sub = await getQuizSubmission(id);
  if (!sub) throw new Error(`No submission ${id}`);
  const { system, userMessage } = await buildQuizPrompt(getVariant(sub.variant)!, sub.name, sub.answers);
  const start = Date.now();
  const result = await generateText({
    model: anthropic("claude-sonnet-5-5"),
    system,
    messages: [{ role: "user", content: userMessage }],
    tools: quizTools,
    stopWhen: stepCountIs(10),
    providerOptions: { anthropic: { thinking: { type: "adaptive" }, effort: effort as "low" | "medium" | "high" } },
  });
  const calls = result.steps.flatMap((s) => s.toolCalls.map((c) => c.toolName));
  const cites = result.text.match(/\]\(https?:\/\/[^)]+\)/g) ?? [];
  console.log(`${((Date.now() - start) / 1000).toFixed(1)}s · tools: ${calls.join(", ") || "none"} · citations: ${cites.length}`);
  console.log(result.text.slice(0, 600));
}

main();
