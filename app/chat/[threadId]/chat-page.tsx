"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useCallback, useMemo, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Plus, Menu, X } from "lucide-react";
import { useChatPersistence } from "@/hooks/use-chat-persistence";
import { SiteHeader } from "@/components/site-header";
import { ChatThread } from "@/components/chat/chat-thread";
import { BookingLink } from "@/components/chat/booking-link";
import { ChatSidebar } from "@/components/chat-sidebar";
import { trackChatEvent } from "@/lib/tracking";
import { createThread } from "@/lib/chat/thread-store";
import { cn } from "@/lib/utils";

// Same booking page the quizzes use, tagged so chat-sourced calls are countable.
const BOOKING_URL = "https://prism.miami/booking?utm_content=chat";

export function ChatPage({ threadId }: { threadId: string }) {
  const router = useRouter();
  const pathname = usePathname();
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

  const handleNewThread = useCallback(async () => {
    const id = await createThread();
    router.push(`/chat/${id}`);
    setSidebarOpen(false);
  }, [router]);

  return (
    <div className="flex h-dvh bg-background">
      {/* Sidebar overlay on mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r bg-background transition-transform duration-200 motion-reduce:transition-none",
          "md:relative md:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
        aria-label="Conversations"
      >
        <div className="flex h-14 items-center justify-between gap-2 border-b px-3 pt-[env(safe-area-inset-top)]">
          <button
            type="button"
            onClick={handleNewThread}
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-input bg-card text-sm font-medium transition-colors hover:border-gold hover:bg-gold/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New conversation
          </button>
          <button
            type="button"
            className="rounded-md p-2 hover:bg-muted md:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close conversations"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <ChatSidebar
          activeThreadId={threadId}
          onSelectThread={(id) => {
            router.push(`/chat/${id}`);
            setSidebarOpen(false);
          }}
          pathname={pathname}
        />
      </aside>

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <SiteHeader
          width="max-w-2xl"
          leading={
            <button
              type="button"
              className="-ml-2 rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground md:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open conversations"
            >
              <Menu className="h-5 w-5" />
            </button>
          }
        >
          <BookingLink
            href={BOOKING_URL}
            onBook={() => trackChatEvent(threadId, "booking_click", "chat")}
          />
        </SiteHeader>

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
              <div className="flex min-h-[45vh] flex-col items-center justify-center text-center">
                <p className="max-w-md font-[family-name:var(--font-display)] text-2xl font-bold leading-snug text-balance">
                  What&apos;s your biggest health struggle right now, or your
                  most important health goal?
                </p>
                <p className="mt-4 max-w-sm text-sm text-muted-foreground text-pretty">
                  Describe it in your own words. Answers cite the research
                  behind them.
                </p>
              </div>
            ) : undefined
          }
        />
      </div>
    </div>
  );
}
