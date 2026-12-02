// app/api/agent/lib/usageLog.ts
//
// One place for the cache and cost lines every generation route logs.

// Claude Sonnet 5.5, dollars per token. A cache write costs 1.25x input.
const PRICE_INPUT = 2 / 1_000_000;
const PRICE_CACHE_WRITE = 2.5 / 1_000_000;
const PRICE_CACHE_READ = 0.1 / 1_000_000;
const PRICE_OUTPUT = 10 / 1_000_000;

interface Usage {
  inputTokens?: number;
  outputTokens?: number;
  inputTokenDetails: {
    cacheReadTokens?: number;
    cacheWriteTokens?: number;
    noCacheTokens?: number;
  };
}

/**
 * Log how much of the input was served from cache, what the request cost,
 * and what it would have cost with no caching.
 */
export function logCacheAndCost(tag: string, usage: Usage): void {
  const d = usage.inputTokenDetails;
  const cacheRead = d.cacheReadTokens ?? 0;
  const cacheWrite = d.cacheWriteTokens ?? 0;
  const noCache = d.noCacheTokens ?? 0;
  const totalInput = usage.inputTokens ?? 0;
  const totalOutput = usage.outputTokens ?? 0;

  const hitRate =
    totalInput > 0 ? ((cacheRead / totalInput) * 100).toFixed(1) : "0.0";

  const costInput =
    cacheRead * PRICE_CACHE_READ +
    cacheWrite * PRICE_CACHE_WRITE +
    noCache * PRICE_INPUT;
  const costOutput = totalOutput * PRICE_OUTPUT;
  const costTotal = costInput + costOutput;
  const costUncached = totalInput * PRICE_INPUT + costOutput;

  console.log(
    `[${tag}] Cache: read: ${cacheRead} · write: ${cacheWrite} · uncached: ${noCache} · hit: ${hitRate}%`
  );
  console.log(
    `[${tag}] Cost: in: $${costInput.toFixed(4)} · out: $${costOutput.toFixed(4)} · total: $${costTotal.toFixed(4)} · saved: $${(costUncached - costTotal).toFixed(4)}`
  );
}
