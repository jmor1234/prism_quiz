"use client";

import { useEffect, useState } from "react";
import { SiteHeader } from "@/components/site-header";

/**
 * Full-screen wait while an assessment is written. The request returns all at
 * once, so there is no real progress to report: the status line describes the
 * kind of work in the order it happens and the caption says how long the wait
 * usually is.
 */
export function GeneratingScreen({
  stages,
  intervalMs,
  estimate,
  homeHref,
}: {
  stages: string[];
  intervalMs: number;
  estimate: string;
  homeHref?: string | null;
}) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(
      () => setIndex((i) => Math.min(i + 1, stages.length - 1)),
      intervalMs
    );
    return () => clearInterval(timer);
  }, [stages.length, intervalMs]);

  return (
    <div className="flex min-h-dvh flex-col quiz-background">
      <SiteHeader homeHref={homeHref} width="max-w-3xl" />
      <main className="flex flex-1 flex-col items-center justify-center px-6 pb-16 text-center">
        <div
          className="h-12 w-12 rounded-full border-[3px] border-gold/25 border-t-gold motion-safe:animate-spin motion-reduce:border-gold"
          aria-hidden="true"
        />
        <p
          className="mt-8 font-[family-name:var(--font-display)] text-xl font-bold text-balance sm:text-2xl"
          role="status"
          aria-live="polite"
        >
          <span
            key={index}
            className="inline-block motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-500"
          >
            {stages[index]}…
          </span>
        </p>
        <p className="mt-3 max-w-xs text-sm text-muted-foreground text-pretty">
          {estimate}
        </p>
      </main>
    </div>
  );
}
