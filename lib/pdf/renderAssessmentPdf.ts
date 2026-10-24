// lib/pdf/renderAssessmentPdf.ts
//
// The user-facing assessment PDF (quiz and partner assessment). Prints the
// v2 design (./v2/, copied from prism_reports); if v2 throws for any reason
// (a verbatim miss, a layout or font failure), prints the previous design
// instead, so a download never fails because of the design.

import { renderReportPdf } from "./v2/generate";
import { markdownToHtml } from "./markdownToHtml";
import { generatePdf } from "./generatePdf";
import { buildQuizHtml } from "@/app/api/quiz/pdf/lib/quizTemplateBuilder";

export async function renderAssessmentPdf(
  markdown: string,
  meta: { reportDate: string; clientName?: string; title?: string }
): Promise<Uint8Array> {
  try {
    const { pdf, pages } = await renderReportPdf(markdown, meta);
    console.log(`[PDF] v2 design: ${pages} pages`);
    return pdf;
  } catch (err) {
    console.error("[PDF] v2 failed, using the previous design:", err);
    return generatePdf(await buildQuizHtml(await markdownToHtml(markdown)));
  }
}
