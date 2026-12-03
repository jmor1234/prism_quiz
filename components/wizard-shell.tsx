"use client";

import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";

/**
 * The frame around every question flow (the quizzes and the cold-traffic
 * assessment): a progress line along the top edge of the screen, the shared
 * header, the step centered in the remaining space, and the navigation
 * pinned to the bottom so Next stays in one place from step to step.
 */
export function WizardShell({
  homeHref,
  progress,
  stepLabel,
  headerExtra,
  footer,
  children,
}: {
  homeHref?: string | null;
  /** 0 to 1. Omit on screens that are not a step (intro, intake, error). */
  progress?: number;
  /** Shown beside the header controls, e.g. "3 of 11". */
  stepLabel?: string;
  headerExtra?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const percent =
    progress === undefined
      ? undefined
      : Math.round(Math.min(1, Math.max(0, progress)) * 100);

  return (
    <div className="flex min-h-dvh flex-col quiz-background">
      {percent !== undefined && (
        <div
          className="fixed inset-x-0 top-0 z-30 h-[3px]"
          role="progressbar"
          aria-label="Assessment progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <div
            className="h-full origin-left rounded-r-full bg-gold transition-transform duration-300 ease-out motion-reduce:transition-none"
            style={{ transform: `scaleX(${percent / 100})` }}
          />
        </div>
      )}

      <SiteHeader homeHref={homeHref}>
        {headerExtra}
        {stepLabel && (
          <span className="mr-1 text-sm tabular-nums text-muted-foreground">
            {stepLabel}
          </span>
        )}
      </SiteHeader>

      <main className="flex flex-1 items-center justify-center overflow-x-hidden px-4 py-8 sm:px-6">
        {children}
      </main>

      {footer && (
        // No rule above the navigation: a long step fades out behind it.
        <footer className="sticky bottom-0 z-10 bg-gradient-to-t from-background from-70% to-transparent px-4 pt-8 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-8">
          <div className="mx-auto max-w-md">{footer}</div>
        </footer>
      )}
    </div>
  );
}
