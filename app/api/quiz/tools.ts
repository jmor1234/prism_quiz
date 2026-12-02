// app/api/quiz/tools.ts
//
// The quiz's evidence tools. Same implementation as the chat agent's search
// and read; the descriptions are the quiz's own.

import { createSearchTool } from "../agent/tools/searchTool";
import { createReadTool } from "../agent/tools/readTool";

export const quizTools = {
  search: createSearchTool({
    description:
      "Semantic web search — finds scientific sources by meaning, not keywords. " +
      "Returns results with highlighted excerpts. Lightweight and fast. " +
      "The highlights are often sufficient to cite a source. " +
      "Make parallel calls for independent research angles.",
    logLabel: "Search",
  }),
  read: createReadTool({
    description:
      "Get focused excerpts from a specific URL you already found. " +
      "Returns query-relevant highlights with more detail than search. " +
      "Use when a search result looks promising and you need more evidence from that source.",
    logLabel: "Read",
  }),
};
