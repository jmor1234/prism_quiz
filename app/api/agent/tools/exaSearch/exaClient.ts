// app/api/agent/tools/exaSearch/exaClient.ts
//
// The one Exa client. The quiz route and the chat agent both search and read
// through these three functions, so rate limiting, failure logging and search
// settings live in one place.

import Exa from "exa-js";
import { exaRateLimiter } from "./rateLimiter";
import { reportFailure } from "../../lib/toolFailure";
import type {
  ExaSearchResponse,
  ExaSearchResult,
  SearchOptions,
} from "./types";

if (!process.env.EXA_API_KEY) {
  throw new Error("EXA_API_KEY environment variable is not set");
}

const exa = new Exa(process.env.EXA_API_KEY);

const HIGHLIGHT_CHARS = 1250;

/**
 * Search scholarly publications and return each hit with highlights.
 *
 * Uses Exa's "lite" search type. Measured 12/2026 on 10 queries these agents
 * wrote, 3 results each with highlights, publication category: "lite"
 * returned the same URL as "auto" for 26 of 30 results, with the same
 * highlight length, at a median 342 ms against 969 ms and $0.004 a search
 * against $0.007. A person is waiting on these searches, so the faster type
 * wins. "lite" rejects the includeText and excludeText filters, which Exa has
 * deprecated; a term that must appear goes in the query itself.
 */
export async function searchExa(
  query: string,
  options?: SearchOptions
): Promise<ExaSearchResponse> {
  return reportFailure("Exa Search", `"${query.slice(0, 80)}"`, () =>
    exaRateLimiter.schedule(async () => {
      const response = await exa.search(query, {
        type: "lite",
        numResults: options?.numResults ?? 3,
        category: "publication",
        contents: {
          highlights: { maxCharacters: HIGHLIGHT_CHARS },
        },
      });

      const results: ExaSearchResult[] = response.results.map((r) => ({
        url: r.url,
        title: r.title ?? "",
        publishedDate: r.publishedDate ?? null,
        author: r.author ?? null,
        highlights: r.highlights ?? [],
      }));

      const cost =
        typeof response.costDollars?.total === "number"
          ? response.costDollars.total
          : 0;

      return { results, costDollars: cost };
    })
  );
}

/** Full text of one page, for the extraction tool. */
export async function getContents(
  url: string,
  maxCharacters: number = 400_000
): Promise<string> {
  return reportFailure("Exa Contents", url, () =>
    exaRateLimiter.schedule(async () => {
      const response = await exa.getContents([url], {
        text: { maxCharacters },
      });

      const result = response.results[0];
      if (!result?.text) {
        throw new Error(`No content retrieved from ${url}`);
      }

      return result.text;
    })
  );
}

/** Highlights from one known page, chosen by relevance to `query`. */
export async function getHighlights(
  url: string,
  query: string,
  maxCharacters: number = 10_000
): Promise<{ url: string; title: string; highlights: string[] }> {
  return reportFailure("Exa Highlights", url, () =>
    exaRateLimiter.schedule(async () => {
      const response = await exa.getContents([url], {
        highlights: { maxCharacters, query },
      });

      const result = response.results[0];
      if (!result) return { url, title: "", highlights: [] };

      return {
        url: result.url,
        title: result.title ?? "",
        highlights: result.highlights ?? [],
      };
    })
  );
}
