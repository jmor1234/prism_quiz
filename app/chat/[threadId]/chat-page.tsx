"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Menu } from "lucide-react";
import { useChatPersistence } from "@/hooks/use-chat-persistence";
import { Wordmark } from "@/components/site-header";
import { ChatHeader } from "@/components/chat/chat-header";
import { ChatThread } from "@/components/chat/chat-thread";
import { BookingLink } from "@/components/chat/booking-link";
import { ChatSidebar } from "@/components/chat/chat-sidebar";
import { trackChatEvent } from "@/lib/tracking";
import { createThread } from "@/lib/chat/thread-store";
import { cn } from "@/lib/utils";

// Same booking page the quizzes use, tagged so chat-sourced calls are countable.
const BOOKING_URL = "https://prism.miami/booking?utm_content=chat";

export function ChatPage({ threadId }: { threadId: string }) {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const transport = useMemo(
    () => new DefaultChatTransport({ api: "/api/agent" }),
    []
  );

  const { messages, setMessages, status, error, sendMessage, stop } = useChat({
    id: threadId,
    transport,
    experimental_throttle: 50,
  });

  const { hydrated } = useChatPersistence({
    threadId,
    messages,
    setMessages,
    status,
  });

  const openThread = useCallback(
    (id: string) => {
      router.push(`/chat/${id}`);
      setSidebarOpen(false);
    },
    [router]
  );

  const startNewThread = useCallback(async () => {
    setSidebarOpen(false);
    // Already on a blank conversation: stay here rather than pile up empties.
    if (hydrated && messages.length === 0) {
      document
        .querySelector<HTMLTextAreaElement>('textarea[name="message"]')
        ?.focus();
      return;
    }
    router.push(`/chat/${await createThread()}`);
  }, [hydrated, messages.length, router]);

  // Escape closes the drawer on a phone.
  useEffect(() => {
    if (!sidebarOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sidebarOpen]);

  return (
    <div className="flex h-dvh bg-background">
      {/* Dims the page behind the drawer on a phone */}
      <div
        className={cn(
          "fixed inset-0 z-40 bg-black/40 transition-opacity duration-200 motion-reduce:transition-none md:hidden",
          sidebarOpen ? "opacity-100" : "pointer-events-none opacity-0"
        )}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[17rem] max-w-[85vw] flex-col bg-sidebar transition-[transform,visibility] duration-200 ease-out motion-reduce:transition-none",
          "md:visible md:static md:z-auto md:translate-x-0",
          // Closed, the drawer is also hidden from the keyboard and screen readers.
          sidebarOpen
            ? "translate-x-0 shadow-2xl md:shadow-none"
            : "invisible -translate-x-full"
        )}
      >
        <ChatSidebar
          activeThreadId={threadId}
          onSelectThread={openThread}
          onNewThread={startNewThread}
          onDeletedActive={async (nextId) =>
            router.replace(`/chat/${nextId ?? (await createThread())}`)
          }
          onClose={() => setSidebarOpen(false)}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <ChatHeader
          // On a wide screen the wordmark lives at the top of the sidebar.
          start={
            <div className="flex items-center gap-1 md:hidden">
              <button
                type="button"
                className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open conversations"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <Link
                href="/quiz"
                aria-label="Prism Health assessments"
                className="rounded-md px-2 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
              >
                <Wordmark />
              </Link>
            </div>
          }
        >
          <BookingLink
            href={BOOKING_URL}
            onBook={() => trackChatEvent(threadId, "booking_click", "chat")}
          />
        </ChatHeader>

        <ChatThread
          messages={messages}
          status={status}
          error={error}
          onSend={(text) => sendMessage({ text })}
          onStop={stop}
          // Booking links the agent shares in its replies
          onLinkClick={(href) => {
            if (href.includes("prism.miami")) {
              trackChatEvent(threadId, "booking_click", "chat");
            }
          }}
          placeholder="Share what's going on…"
          emptyState={
            hydrated ? (
              <div className="max-w-xl text-center">
                <h1 className="font-[family-name:var(--font-display)] text-[1.75rem] font-bold leading-tight text-balance sm:text-[2rem]">
                  What&apos;s your biggest health struggle right now?
                </h1>
                <p className="mx-auto mt-3 max-w-sm text-[15px] leading-relaxed text-muted-foreground text-pretty">
                  Describe it in your own words, or share a health goal.
                  Answers cite the research behind them.
                </p>
              </div>
            ) : undefined
          }
        />
      </div>
    </div>
  );
}
