import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { ModeToggle } from "@/components/ui/mode-toggle";

export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2.5" translate="no">
      <svg
        viewBox="0 0 16 14"
        className="h-3.5 w-4 text-gold"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M8 1 15 13H1L8 1Z" />
      </svg>
      <span className="text-[13px] font-semibold tracking-[0.32em] text-foreground">
        PRISM
      </span>
    </span>
  );
}

/**
 * The one header every public page shares: wordmark on the left, page
 * actions and the theme toggle on the right.
 *
 * `homeHref` is null on the partner assessment, whose visitors arrive from a
 * partner's link and should not be routed into Prism's own quiz list.
 */
export function SiteHeader({
  homeHref = "/quiz",
  leading,
  children,
  className,
  width = "max-w-5xl",
}: {
  homeHref?: string | null;
  /** Rendered before the wordmark, e.g. a menu button. */
  leading?: ReactNode;
  children?: ReactNode;
  className?: string;
  width?: string;
}) {
  return (
    <header
      className={cn(
        "sticky top-0 z-20 border-b bg-background/95 pt-[env(safe-area-inset-top)]",
        className
      )}
    >
      <div
        className={cn(
          "mx-auto flex h-14 items-center justify-between gap-4 px-4 sm:px-6",
          width
        )}
      >
        <div className="flex items-center gap-2">
          {leading}
          {homeHref ? (
            <Link
              href={homeHref}
              aria-label="Prism Health assessments"
              className="-mx-2 rounded-md px-2 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              <Wordmark />
            </Link>
          ) : (
            <Wordmark />
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {children}
          <ModeToggle />
        </div>
      </div>
    </header>
  );
}
