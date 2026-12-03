"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { useAgentPersistence } from "@/hooks/use-agent-persistence";
import { Wordmark } from "@/components/site-header";
import { ChatHeader } from "@/components/chat/chat-header";
import { ChatThread } from "@/components/chat/chat-thread";
import { BookingLink } from "@/components/chat/booking-link";
import { trackEvent } from "@/lib/tracking";

const AUTO_TRIGGER_TEXT =
  "I just finished the quiz and read through my assessment. I clicked to chat with you to learn more.";

export function AgentPage({
  quizId,
  variantSlug,
  bookingUrl,
}: {
  quizId: string;
  variantSlug: string;
  bookingUrl: string;
}) {
  const hasTriggeredFirstMessage = useRef(false);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/agent",
        body: { quizId },
      }),
    [quizId]
  );

  const { messages, setMessages, status, error, sendMessage, stop } = useChat({
    id: quizId,
    transport,
    experimental_throttle: 50,
  });

  const { hydrated } = useAgentPersistence({ quizId, messages, setMessages, status });

  // Auto-trigger first message (hidden from UI)
  // Waits for IndexedDB hydration to complete before deciding
  useEffect(() => {
    if (hasTriggeredFirstMessage.current) return;
    if (!hydrated) return;
    if (messages.length > 0) return;

    hasTriggeredFirstMessage.current = true;
    sendMessage({ text: AUTO_TRIGGER_TEXT });
  }, [hydrated, messages.length, sendMessage]);

  return (
    <div className="flex h-dvh flex-col bg-background">
      <ChatHeader
        start={
          <>
            {/* On a phone the way back to the results is an arrow before the
                wordmark; there is no room for it beside the booking link. */}
            <Link
              href={`/quiz/${variantSlug}`}
              aria-label="Back to your results"
              className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:hidden"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </Link>
            <Link
              href="/quiz"
              aria-label="Prism Health assessments"
              className="rounded-md px-2 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              <Wordmark />
            </Link>
          </>
        }
      >
        <Link
          href={`/quiz/${variantSlug}`}
          className="mr-1 hidden items-center gap-1 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:inline-flex"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Your results
        </Link>
        <BookingLink
          href={bookingUrl}
          onBook={() => trackEvent(quizId, "booking_click", "agent")}
        />
      </ChatHeader>

      <ChatThread
        messages={messages}
        hiddenFirstMessageText={AUTO_TRIGGER_TEXT}
        status={status}
        error={error}
        onSend={(text) => sendMessage({ text })}
        onStop={stop}
        // Booking links the agent shares in its replies
        onLinkClick={(href) => {
          if (href.includes("prism.miami")) {
            trackEvent(quizId, "booking_click", "agent");
          }
        }}
        placeholder="Ask about your results…"
      />
    </div>
  );
}
