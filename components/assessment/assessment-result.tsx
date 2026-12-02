"use client";

import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { primaryButtonClass } from "@/components/quiz/quiz-theme";
import { SiteHeader } from "@/components/site-header";
import { buildBookingUrl } from "@/lib/utmStorage";

function trackEngagement(assessmentId: string, type: string) {
  fetch("/api/assessment/engagement", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ assessmentId, type }),
    keepalive: true,
  }).catch(() => {});
}

export function AssessmentResult({
  report,
  resultId,
  bookingUrl,
}: {
  report: string;
  resultId: string;
  bookingUrl: string;
}) {
  const ctaUrl = buildBookingUrl(bookingUrl);

  // The model returns two paragraphs and a closing sentence as plain prose.
  const paragraphs = report
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const closingIndex = paragraphs.length > 1 ? paragraphs.length - 1 : -1;

  return (
    <div className="flex min-h-dvh flex-col quiz-background">
      {/* One next step on this page, so the header does not link away. */}
      <SiteHeader homeHref={null} width="max-w-3xl" />

      <main className="flex-1 px-5 pb-20 pt-10 sm:px-6 sm:pt-14">
        <div className="mx-auto max-w-[38rem] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-500">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight sm:text-4xl">
            Your Health Assessment
          </h1>
          <div className="mt-5 h-px w-16 bg-gold" aria-hidden="true" />

          <div className="mt-8 space-y-6">
            {paragraphs.map((paragraph, i) => (
              <p
                key={i}
                className={cn(
                  "text-[17px] leading-[1.8] text-pretty",
                  i === closingIndex
                    ? "font-semibold text-foreground"
                    : "text-foreground/90"
                )}
              >
                {paragraph}
              </p>
            ))}
          </div>

          <a
            href={ctaUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEngagement(resultId, "booking_click")}
            className={cn(primaryButtonClass, "mt-10 w-full")}
          >
            Take the Next Step With Prism
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </a>
          <p className="mt-3 text-center text-sm text-muted-foreground">
            Start your root-cause health journey today
          </p>
        </div>
      </main>
    </div>
  );
}
