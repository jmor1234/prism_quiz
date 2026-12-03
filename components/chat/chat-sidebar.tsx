"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MoreHorizontal, Pencil, SquarePen, Trash2, X } from "lucide-react";
import {
  THREADS_CHANGED,
  deleteThread,
  isUntouched,
  listThreads,
  renameThread,
  type ThreadMeta,
} from "@/lib/chat/thread-store";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Wordmark } from "@/components/site-header";
import { cn } from "@/lib/utils";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold";

/**
 * The conversation list: the wordmark, a button to start a new conversation
 * and every conversation the visitor has written in, newest first.
 */
export function ChatSidebar({
  activeThreadId,
  onSelectThread,
  onNewThread,
  onDeletedActive,
  onClose,
}: {
  activeThreadId: string;
  onSelectThread: (id: string) => void;
  onNewThread: () => void;
  /** The open conversation was deleted; `nextId` is the newest one left, if any. */
  onDeletedActive: (nextId: string | null) => void;
  /** Closes the drawer on a phone. */
  onClose: () => void;
}) {
  const [threads, setThreads] = useState<ThreadMeta[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    setThreads((await listThreads()).filter((t) => !isUntouched(t)));
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener(THREADS_CHANGED, refresh);
    return () => window.removeEventListener(THREADS_CHANGED, refresh);
  }, [refresh]);

  useEffect(() => {
    if (editingId) editInputRef.current?.select();
  }, [editingId]);

  const commitRename = async (id: string) => {
    const title = editInputRef.current?.value.trim();
    setEditingId(null);
    if (title) await renameThread(id, title);
  };

  const confirmDelete = async (id: string) => {
    setConfirmingId(null);
    await deleteThread(id);
    if (id === activeThreadId) {
      const next = (await listThreads()).find((t) => !isUntouched(t));
      onDeletedActive(next?.id ?? null);
    }
  };

  return (
    <>
      <div className="flex h-14 shrink-0 items-center justify-between pl-5 pr-3 pt-[env(safe-area-inset-top)]">
        <Link
          href="/quiz"
          aria-label="Prism Health assessments"
          className={cn("-mx-2 rounded-md px-2 py-2", focusRing)}
        >
          <Wordmark />
        </Link>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close conversations"
          className={cn(
            "rounded-lg p-2 text-muted-foreground hover:bg-foreground/5 hover:text-foreground md:hidden",
            focusRing
          )}
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="px-2 pt-2">
        <button
          type="button"
          onClick={onNewThread}
          className={cn(
            "flex h-10 w-full items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-colors hover:bg-foreground/[0.06]",
            focusRing
          )}
        >
          <SquarePen className="h-4 w-4 text-gold-ink" aria-hidden="true" />
          New conversation
        </button>
      </div>

      <nav
        aria-label="Conversations"
        className="mt-5 min-h-0 flex-1 overflow-y-auto px-2 pb-4"
      >
        {threads.length > 0 && (
          <h2 className="px-3 pb-2 text-xs font-medium text-muted-foreground">
            Recent
          </h2>
        )}
        <ul className="space-y-0.5">
          {threads.map((thread) => {
            const isActive = thread.id === activeThreadId;

            if (thread.id === confirmingId) {
              return (
                <li
                  key={thread.id}
                  className="flex h-9 items-center justify-between gap-2 rounded-lg bg-foreground/[0.06] pl-3 pr-1.5 text-sm"
                >
                  <span className="truncate text-muted-foreground">Delete?</span>
                  <span className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      autoFocus
                      onClick={() => confirmDelete(thread.id)}
                      className={cn(
                        "rounded-md px-2 py-1 text-xs font-medium text-destructive hover:bg-destructive/10",
                        focusRing
                      )}
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingId(null)}
                      className={cn(
                        "rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground",
                        focusRing
                      )}
                    >
                      Cancel
                    </button>
                  </span>
                </li>
              );
            }

            if (thread.id === editingId) {
              return (
                <li key={thread.id}>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      commitRename(thread.id);
                    }}
                  >
                    <input
                      ref={editInputRef}
                      defaultValue={thread.title}
                      aria-label="Conversation name"
                      onBlur={() => commitRename(thread.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      className="h-9 w-full rounded-lg border border-gold/70 bg-card px-3 text-sm outline-none"
                    />
                  </form>
                </li>
              );
            }

            return (
              <li
                key={thread.id}
                className={cn(
                  "group relative flex h-9 items-center rounded-lg text-sm transition-colors",
                  isActive
                    ? "bg-foreground/[0.07] text-foreground"
                    : "text-foreground/75 hover:bg-foreground/[0.04] hover:text-foreground"
                )}
              >
                <button
                  type="button"
                  onClick={() => onSelectThread(thread.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "h-full min-w-0 flex-1 truncate rounded-lg pl-3 pr-2 text-left",
                    focusRing
                  )}
                >
                  {thread.title}
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      aria-label={`Options for ${thread.title}`}
                      className={cn(
                        // Hidden until the row is hovered or focused, except
                        // on touch screens, which have no hover.
                        "mr-1 hidden shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-foreground/[0.08] hover:text-foreground group-hover:block group-focus-within:block data-[state=open]:block [@media(hover:none)]:block",
                        focusRing
                      )}
                    >
                      <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    className="min-w-36"
                    // Both items replace this row, so there is no trigger to
                    // hand focus back to; the rename field takes it instead.
                    onCloseAutoFocus={(e) => e.preventDefault()}
                  >
                    <DropdownMenuItem onSelect={() => setEditingId(thread.id)}>
                      <Pencil aria-hidden="true" />
                      Rename
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={() => setConfirmingId(thread.id)}
                    >
                      <Trash2 aria-hidden="true" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
