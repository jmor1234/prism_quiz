// app/api/agent/tools/depthTool/extraction/agent.ts

import { anthropic } from "@ai-sdk/anthropic";
import { generateObject } from "ai";
import { extractionSchema } from "./schema";
import { getExtractionPrompt } from "./prompt";
import { withRetry } from "../../../lib/llmRetry";
import type { ExtractionOutput } from "../types";

export async function extractFromDocument(
  fullText: string,
  objective: string,
  currentDate: string
): Promise<ExtractionOutput> {
  return withRetry(
    async (signal) => {
      const { object } = await generateObject({
        model: anthropic("claude-haiku-5-5"),
        schema: extractionSchema,
        providerOptions: {
          anthropic: { effort: "low", structuredOutputMode: "outputFormat" },
        },
        prompt: getExtractionPrompt(fullText, objective, currentDate),
        abortSignal: signal,
      });

      return object;
    },
    "extraction"
  );
}
