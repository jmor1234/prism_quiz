import { generateObject } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { getLogger } from '@/app/api/chat/lib/traceLogger';
import { FinalSynthesisAgentInput } from './types';
import { finalSynthesisAgentOutputSchema, FinalSynthesisAgentOutput } from './schema';
import { getFinalSynthesisPrompt } from './prompt';
import { withRetry } from '@/app/api/chat/lib/llmRetry';
import { getPhaseTimeoutMs } from '@/app/api/chat/lib/retryConfig';

const TOOL_NAME = 'finalSynthesisAgent';
const LLM_MODEL_NAME = 'claude-sonnet-4-20250514';

export async function generateFinalReport(
  input: FinalSynthesisAgentInput
): Promise<FinalSynthesisAgentOutput> {
  const logger = getLogger();
  let llmOutput: FinalSynthesisAgentOutput | null = null;
  let llmError: unknown = null;

  logger?.logToolCallStart(TOOL_NAME, {
    mainResearchObjective: input.researchPlan.focusedObjective.substring(0, 150),
    consolidatedDocumentsCount: input.consolidatedDocuments.length,
  });

  try {
    const { object: synthesisResult, usage } = await withRetry(
      (signal) =>
        generateObject({
          model: anthropic(LLM_MODEL_NAME),
          schema: finalSynthesisAgentOutputSchema,
          prompt: getFinalSynthesisPrompt(input),
          abortSignal: signal,
        }),
      { phase: 'finalSynthesis', timeoutMs: getPhaseTimeoutMs('finalSynthesis') }
    );
    llmOutput = synthesisResult as FinalSynthesisAgentOutput;

    logger?.logToolInternalStep(TOOL_NAME, 'LLM_CALL_SUCCESS', {
      usage,
      outputSummary: {
        thinkingLength: llmOutput.thinking?.length || 0,
        finalDocumentLength: llmOutput.finalDocument.length,
      },
    });
    // Console visibility for token usage (mirrors other agents' style)
    console.log(`[` + TOOL_NAME + `] LLM synthesis complete for ` +
      `${input.consolidatedDocuments.length} docs. ` +
      `📊 Tokens: ${usage.inputTokens?.toLocaleString?.() ?? 'n/a'} in / ` +
      `${usage.outputTokens?.toLocaleString?.() ?? 'n/a'} out / ` +
      `${(usage.totalTokens as number | undefined) ?? 'n/a'} total`);
  } catch (error) {
    llmError = error;
    logger?.logToolInternalStep(TOOL_NAME, 'LLM_CALL_ERROR', {
      error: error instanceof Error ? { message: error.message, name: error.name } : String(error),
    });
    // Log non-timeout errors to console for quick visibility
    try {
      const message = error instanceof Error ? error.message : String(error);
      const name = error instanceof Error ? error.name : 'Error';
      const isTimeout = name === 'AbortError' || /timeout|abort|etimedout|operation was aborted/i.test(message);
      if (!isTimeout) {
        console.error(`[${TOOL_NAME}] Non-timeout error:`, error);
      }
    } catch {}
    throw new Error(
      `[${TOOL_NAME}] Final synthesis LLM call failed: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }

  logger?.logToolCallEnd(TOOL_NAME, llmOutput, llmError);
  return llmOutput as FinalSynthesisAgentOutput;
}


