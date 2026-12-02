"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, FileDown, Link2, MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { buildBookingUrl } from "@/lib/utmStorage";
import { trackEvent, trackBestlifeEvent } from "@/lib/tracking";
import { extractCitationUrls } from "@/lib/message-utils";
import { ACCENT } from "@/components/quiz/quiz-theme";
import { Response } from "@/components/ai-elements/response";
import { Loader } from "@/components/ai-elements/loader";
import { SiteHeader } from "@/components/site-header";
import { getPrismAssessmentResultUrl } from "@/lib/quiz/resultUrl";
import type { VariantConfig } from "@/lib/quiz/types";

const secondaryAction = cn(
  "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border bg-card px-4",
  "text-sm font-medium",
  "transition-[border-color,background-color] duration-200",
  "hover:border-gold/60 hover:bg-gold/[0.08]",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-background",
  "disabled:cursor-progress disabled:opacity-70"
);

export function QuizResult({
  result,
  variant,
}: {
  result: { id: string; report: string };
  variant: VariantConfig;
}) {
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  // Set when the clipboard is blocked, so the person can copy by hand.
  const [manualLink, setManualLink] = useState<string | null>(null);

  // The prism-assessment pillar uses fully separate engagement + PDF endpoints
  const isPrismAssessment = variant.slug === "prism-assessment";
  const trackQuizEvent = isPrismAssessment ? trackBestlifeEvent : trackEvent;
  const pdfEndpoint = isPrismAssessment ? "/api/bestlife/pdf" : "/api/quiz/pdf";

  const sources = useMemo(
    () => extractCitationUrls(result.report),
    [result.report]
  );

  const copyResultLink = useCallback(async () => {
    const url = getPrismAssessmentResultUrl(result.id);
    try {
      await navigator.clipboard.writeText(url);
      setManualLink(null);
      setLinkCopied(true);
    } catch {
      setManualLink(url);
    }
  }, [result.id]);

  // Reset the "Copied" label after 2s. Effect-driven so the timer is
  // cleaned up if the component unmounts first.
  useEffect(() => {
    if (!linkCopied) return;
    const timer = setTimeout(() => setLinkCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [linkCopied]);

  const downloadPdf = useCallback(async () => {
    trackQuizEvent(result.id, "pdf_download", "assessment");
    setIsDownloadingPdf(true);
    setPdfError(null);

    // Open a new tab synchronously (within user gesture context) so mobile
    // browsers don't block it. We'll direct it to the PDF once generated.
    const pdfTab = window.open("", "_blank");

    try {
      const response = await fetch(pdfEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quizId: result.id }),
      });

      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ error: response.statusText }));
        throw new Error(
          errorData.error || `PDF generation failed: ${response.statusText}`
        );
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);

      if (pdfTab) {
        pdfTab.location.href = url;
      } else {
        // Fallback if popup was blocked: download in current tab
        const a = document.createElement("a");
        a.href = url;
        a.download = `prism-assessment-${result.id.slice(0, 8)}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error("[Quiz PDF] Download error:", err);
      // Close the blank tab if generation failed
      if (pdfTab) pdfTab.close();
      setPdfError(
        "We couldn't create the PDF just now. Your assessment is still here. Try again in a moment."
      );
    } finally {
      setIsDownloadingPdf(false);
    }
  }, [result.id, trackQuizEvent, pdfEndpoint]);

  return (
    <div className="min-h-screen quiz-background flex flex-col">
      <SiteHeader homeHref={isPrismAssessment ? null : "/quiz"} />

      <main className="flex-1 px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
        <div className="mx-auto max-w-[44rem] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-500">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-ink">
            {variant.name}
          </p>

          <article className="mt-4 rounded-2xl border bg-card px-5 py-7 shadow-[0_1px_2px_rgb(61_50_37/0.05),0_12px_32px_-12px_rgb(61_50_37/0.12)] sm:px-10 sm:py-10 dark:shadow-none">
            <Response variant="report">{result.report}</Response>

            {sources.length > 0 && (
              <section
                aria-labelledby="sources-heading"
                className="mt-10 border-t pt-6"
              >
                <h2
                  id="sources-heading"
                  className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground"
                >
                  Research cited · {sources.length}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Each underlined phrase above links to one of these studies.
                </p>
                <ol className="mt-4 space-y-2.5">
                  {sources.map((source, i) => (
                    <li key={source.url} className="flex gap-3 text-sm">
                      <span className="w-5 shrink-0 text-right tabular-nums text-muted-foreground">
                        {i + 1}
                      </span>
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-w-0 rounded-sm leading-snug hover:text-gold-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                      >
                        <span className="underline decoration-gold decoration-[1.5px] underline-offset-[3px]">
                          {source.title}
                        </span>
                        {source.domain && (
                          <span className="ml-2 whitespace-nowrap text-xs text-muted-foreground">
                            {source.domain}
                          </span>
                        )}
                      </a>
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </article>

          {/* Next step */}
          <section className="mt-8 rounded-2xl border border-gold/40 bg-gold/[0.08] px-5 py-6 sm:px-8 sm:py-8">
            <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-balance">
              Talk through your results with our team
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground text-pretty">
              {variant.bookingTransition ??
                "Free intro call to discuss your results and how we can help."}
            </p>
            <a
              href={variant.ctaUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                e.preventDefault();
                trackQuizEvent(result.id, "booking_click", "assessment");
                window.open(
                  buildBookingUrl(variant.ctaUrl),
                  "_blank",
                  "noopener,noreferrer"
                );
              }}
              className={cn(
                "mt-5 flex h-14 w-full items-center justify-center gap-2.5 rounded-xl px-6",
                "text-base font-semibold shadow-sm",
                "transition-[background-color,box-shadow] duration-200 hover:shadow-md",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                ACCENT.base,
                ACCENT.text
              )}
            >
              Book a Free Call With Us
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </a>
          </section>

          {/* Secondary actions */}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {!isPrismAssessment && (
              <Link
                href={`/explore/${result.id}`}
                prefetch={false}
                onClick={() => trackEvent(result.id, "agent_opened", "assessment")}
                className={secondaryAction}
              >
                <MessageCircle className="h-4 w-4 text-gold-ink" aria-hidden="true" />
                Ask our health agent about this
              </Link>
            )}

            <button
              type="button"
              onClick={downloadPdf}
              disabled={isDownloadingPdf}
              className={secondaryAction}
            >
              {isDownloadingPdf ? (
                <Loader className="h-4 w-4" />
              ) : (
                <FileDown className="h-4 w-4 text-gold-ink" aria-hidden="true" />
              )}
              {isDownloadingPdf ? "Creating PDF…" : "Download as PDF"}
            </button>

            {/* Durable result link: prism-assessment only (a public viewer
                route exists at /quiz/prism-assessment/result/{id}) */}
            {isPrismAssessment && (
              <button
                type="button"
                onClick={copyResultLink}
                className={secondaryAction}
              >
                <Link2 className="h-4 w-4 text-gold-ink" aria-hidden="true" />
                {linkCopied ? "Link copied" : "Copy link to your results"}
              </button>
            )}
          </div>

          <div aria-live="polite">
            {pdfError && (
              <p className="mt-3 rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {pdfError}
              </p>
            )}
            {manualLink && (
              <div className="mt-3 rounded-lg border bg-card px-4 py-3 text-sm">
                <p className="text-muted-foreground">
                  Copy this link to come back to your results:
                </p>
                <input
                  readOnly
                  value={manualLink}
                  onFocus={(e) => e.currentTarget.select()}
                  aria-label="Link to your results"
                  className="mt-2 w-full rounded-md border bg-background px-3 py-2 font-mono text-xs"
                />
              </div>
            )}
          </div>

          {!isPrismAssessment && (
            <p className="mt-10 text-center text-sm">
              <Link
                href="/quiz"
                className="rounded-sm text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
              >
                Browse the other assessments
              </Link>
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
