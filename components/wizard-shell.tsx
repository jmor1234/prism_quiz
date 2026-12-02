"use client";

import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";

/**
 * The frame around every question flow (the quizzes and the cold-traffic
 * assessment): shared header, a progress line directly under it, the step
 * centered in the remaining space, and the navigation pinned to the bottom.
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
      <SiteHeader homeHref={homeHref} width="max-w-3xl" className="border-b-0">
        {headerExtra}
        {stepLabel && (
          <span className="mr-1 text-sm tabular-nums text-muted-foreground">
            {stepLabel}
          </span>
        )}
      </SiteHeader>

      {/* Progress line. It replaces the header's bottom border, and stays as
          an empty track on non-step screens so the layout does not jump. */}
      <div
        className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 h-[3px] bg-border"
        {...(percent !== undefined && {
          role: "progressbar",
          "aria-label": "Assessment progress",
          "aria-valuemin": 0,
          "aria-valuemax": 100,
          "aria-valuenow": percent,
        })}
      >
        {percent !== undefined && (
          <div
            className="h-full origin-left bg-gold transition-transform duration-300 ease-out motion-reduce:transition-none"
            style={{ transform: `scaleX(${percent / 100})` }}
          />
        )}
      </div>

      <main className="flex flex-1 items-center justify-center overflow-x-hidden px-4 py-10 sm:px-6">
        {children}
      </main>

      {footer && (
        <footer className="sticky bottom-0 z-10 border-t bg-background/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          <div className="mx-auto max-w-md">{footer}</div>
        </footer>
      )}
    </div>
  );
}
