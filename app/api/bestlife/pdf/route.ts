// app/api/bestlife/pdf/route.ts
//
// User-facing PDF export for the partner assessment (prism-assessment).
// Mirrors /api/quiz/pdf but reads from the isolated bestlife-* storage.

import { getBestLifeResult } from "@/server/bestLifeResults";
import { getBestLifeSubmission } from "@/server/bestLifeSubmissions";
import { getVariant } from "@/lib/quiz/variants";
import { renderAssessmentPdf } from "@/lib/pdf/renderAssessmentPdf";

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { quizId: string };
    const { quizId } = body;

    if (!quizId || typeof quizId !== "string") {
      return new Response(
        JSON.stringify({ error: "quizId is required and must be a string" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    console.log(`\n[BestLife PDF] Starting export for: ${quizId}`);

    const result = await getBestLifeResult(quizId);

    if (!result) {
      console.error(`[BestLife PDF] Not found: ${quizId}`);
      return new Response(
        JSON.stringify({ error: `Quiz result not found for quizId: ${quizId}` }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    }

    const submission = await getBestLifeSubmission(quizId);
    const pdfBuffer = await renderAssessmentPdf(result.report, {
      reportDate: result.createdAt.slice(0, 10),
      clientName: submission?.name,
      title: (submission && getVariant(submission.variant)?.name) || undefined,
    });

    const filename = `prism-assessment-${quizId.slice(0, 8)}.pdf`;

    console.log(`[BestLife PDF] Export complete: ${filename} (${pdfBuffer.length} bytes)\n`);

    const buffer = Buffer.from(pdfBuffer);
    const pdfBlob = new Blob([buffer], { type: "application/pdf" });

    return new Response(pdfBlob, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": pdfBuffer.length.toString(),
      },
    });
  } catch (error) {
    console.error("[BestLife PDF] Error:", error);
    return new Response(
      JSON.stringify({
        error:
          error instanceof Error
            ? error.message
            : "Unknown error during PDF generation",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
