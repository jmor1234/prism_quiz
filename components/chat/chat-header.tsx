import type { ReactNode } from "react";
import { ModeToggle } from "@/components/ui/mode-toggle";

/**
 * The bar across the top of a chat. It has no rule under it: the messages
 * fade out beneath it instead.
 */
export function ChatHeader({
  start,
  children,
}: {
  /** Left side: navigation and the wordmark. */
  start?: ReactNode;
  /** Right side, before the theme toggle. */
  children?: ReactNode;
}) {
  return (
    <header className="box-content flex h-14 shrink-0 items-center justify-between gap-3 px-3 pt-[env(safe-area-inset-top)] sm:px-4">
      <div className="flex min-w-0 items-center gap-1">{start}</div>
      <div className="flex shrink-0 items-center gap-1.5">
        {children}
        <ModeToggle />
      </div>
    </header>
  );
}
