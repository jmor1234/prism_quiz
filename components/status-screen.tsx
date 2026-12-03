import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";

/**
 * A full-page message with one or two ways forward: something went wrong,
 * or the page does not exist.
 */
export function StatusScreen({
  title,
  message,
  homeHref,
  children,
}: {
  /** Passed to the header; null keeps the wordmark from linking away. */
  homeHref?: string | null;
  title: string;
  message: string;
  /** The actions, as buttons or links. */
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col quiz-background">
      <SiteHeader homeHref={homeHref} />
      <main className="flex flex-1 items-center justify-center px-6 pb-24">
        <div className="max-w-md text-center">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight text-balance">
            {title}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground text-pretty">
            {message}
          </p>
          <div className="mt-8 flex flex-col items-stretch justify-center gap-2 sm:flex-row sm:items-center">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
