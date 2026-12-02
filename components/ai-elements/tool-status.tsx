"use client";

import { cn } from "@/lib/utils";

export type ToolStatusProps = {
  /** What the agent is doing right now, e.g. "Searching the research…" */
  action: string;
  className?: string;
};

/** A quiet one-line status shown while the agent works. */
export const ToolStatus = ({ action, className }: ToolStatusProps) => (
  <div
    className={cn(
      "flex items-center gap-3 py-3 text-sm text-muted-foreground",
      className
    )}
    role="status"
    aria-live="polite"
  >
    <span className="relative flex h-2 w-2" aria-hidden="true">
      <span className="absolute inline-flex h-full w-full rounded-full bg-gold opacity-60 motion-safe:animate-ping" />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-gold" />
    </span>
    <span>{action}</span>
  </div>
);
