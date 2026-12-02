// app/api/agent/tools/searchTool.ts

import { tool } from "ai";
import { z } from "zod";
import { searchExa } from "./exaSearch/exaClient";

function domain(url: string): string {
  try {
    return new URL(url).hostname.replace("www.", "");
  } catch {
    return url;
  }
}

/**
 * Build a search tool. The quiz and the chat agent share the implementation
 * and differ only in the description, which is what tells each model when to
 * reach for it, and in the log label.
 */
export function createSearchTool({
  description,
  logLabel,
}: {
  description: string;
  logLabel: string;
}) {
  return tool({
    description,
    inputSchema: z.object({
      query: z
        .string()
        .describe(
          "Describe the ideal document to find. Rich, descriptive queries outperform keywords. Include any term that must appear, such as a compound or condition name."
        ),
    }),
    execute: async ({ query }) => {
      const start = Date.now();

      const { results } = await searchExa(query, { numResults: 3 });

      const ms = Date.now() - start;
      const tok = Math.round(JSON.stringify(results).length / 4);

      console.log(
        `[${logLabel}] "${query.slice(0, 80)}" → ${results.length} results · ${ms}ms · ~${tok} tok`
      );
      for (let i = 0; i < results.length; i++) {
        console.log(`  ${i + 1}. ${domain(results[i].url)} - ${results[i].title}`);
      }

      return results;
    },
  });
}

export const searchTool = createSearchTool({
  description:
    "Search for research to build your reasoning. Nearly instantaneous. " +
    "Use this as you think, not after. Searches by meaning, not keywords. " +
    "Returns results with highlighted excerpts, often sufficient to cite. " +
    "Make parallel calls for different research angles.",
  logLabel: "Agent Search",
});
