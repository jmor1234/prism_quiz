import type { CitationSource } from "@/lib/message-utils";
import { cn } from "@/lib/utils";

/**
 * The studies a piece of writing cites, numbered in the order they appear.
 * Used under a quiz result and under each chat answer.
 */
export function SourceList({
  sources,
  className,
}: {
  sources: CitationSource[];
  className?: string;
}) {
  return (
    <ol className={cn("space-y-2.5", className)}>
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
  );
}
