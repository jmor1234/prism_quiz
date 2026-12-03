"use client";

import { useMemo, useState, type MouseEvent, type ReactNode } from "react";
import { isToolUIPart, getToolName, type ChatStatus, type UIMessage } from "ai";
import { ArrowDown, ChevronDown } from "lucide-react";
import { StickToBottom, useStickToBottomContext } from "use-stick-to-bottom";
import { Response } from "@/components/ai-elements/response";
import { SourceList } from "@/components/source-list";
import { Composer } from "@/components/chat/composer";
import { extractMessageText, extractCitationUrls } from "@/lib/message-utils";
import { cn } from "@/lib/utils";

const TOOL_LABELS: Record<string, string> = {
  search: "Searching the research…",
  read: "Reading a source…",
  extract_findings: "Analyzing a source…",
};

// Messages and the composer share one column so their edges line up.
const COLUMN = "mx-auto w-full max-w-2xl";
const GUTTER = "px-4 sm:px-6";

/**
 * The conversation itself: messages, the working status line, the sources
 * behind each answer, and the composer. Shared by the post-quiz chat and
 * the standalone chat, which differ only in their header and opening state.
 */
export function ChatThread({
  messages,
  hiddenFirstMessageText,
  status,
  error,
  onSend,
  onStop,
  onLinkClick,
  placeholder,
  emptyState,
}: {
  messages: UIMessage[];
  /** A first user message with exactly this text is sent but not shown. */
  hiddenFirstMessageText?: string;
  status: ChatStatus;
  error?: Error;
  onSend: (text: string) => void;
  onStop: () => void;
  /** Called with the href of any link clicked inside the conversation. */
  onLinkClick?: (href: string) => void;
  placeholder: string;
  /** Shown before the first message, with the composer placed under it. */
  emptyState?: ReactNode;
}) {
  const isStreaming = status === "streaming" || status === "submitted";

  const visibleMessages = useMemo(
    () =>
      hiddenFirstMessageText
        ? messages.filter(
            (m, i) =>
              !(
                i === 0 &&
                m.role === "user" &&
                m.parts.some(
                  (p) => p.type === "text" && p.text === hiddenFirstMessageText
                )
              )
          )
        : messages,
    [messages, hiddenFirstMessageText]
  );

  // What the agent is doing now, read off the in-flight tool call if any.
  const workingLabel = useMemo(() => {
    if (!isStreaming) return null;
    const last = messages[messages.length - 1];
    if (last?.role === "assistant") {
      for (const part of last.parts) {
        if (
          isToolUIPart(part) &&
          part.state !== "output-available" &&
          part.state !== "output-error"
        ) {
          return TOOL_LABELS[getToolName(part)] ?? "Working…";
        }
      }
      // Text is already streaming in; the words themselves show progress.
      if (last.parts.some((p) => p.type === "text" && p.text.length > 0)) {
        return null;
      }
    }
    return "Thinking…";
  }, [isStreaming, messages]);

  const handleClick = (e: MouseEvent) => {
    const href = (e.target as HTMLElement).closest("a")?.getAttribute("href");
    if (href) onLinkClick?.(href);
  };

  const isEmpty =
    !!emptyState && visibleMessages.length === 0 && !isStreaming;
  const lastId = visibleMessages[visibleMessages.length - 1]?.id;

  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col",
        // Before the first message, a wide screen centers the question and
        // the composer together. A phone keeps the composer at the bottom,
        // above the keyboard.
        isEmpty && "md:justify-center md:pb-[14vh]"
      )}
    >
      {isEmpty ? (
        <div
          className={cn(
            "flex flex-1 items-center justify-center md:flex-none md:pb-8",
            GUTTER
          )}
        >
          {emptyState}
        </div>
      ) : (
        <div className="relative min-h-0 flex-1">
          <StickToBottom
            className="h-full overflow-y-auto overscroll-contain"
            initial="instant"
            resize="smooth"
            role="log"
          >
            <StickToBottom.Content
              className={cn(COLUMN, GUTTER, "flex flex-col gap-7 pb-10 pt-6")}
              onClick={handleClick}
            >
              {visibleMessages.map((message) =>
                message.role === "user" ? (
                  <div
                    key={message.id}
                    className="is-user max-w-[85%] self-end whitespace-pre-wrap break-words rounded-3xl bg-secondary px-[1.125rem] py-2.5 text-base leading-relaxed"
                  >
                    {extractMessageText(message)}
                  </div>
                ) : (
                  <AssistantMessage
                    key={message.id}
                    message={message}
                    // Sources wait until the answer has finished arriving.
                    complete={!(isStreaming && message.id === lastId)}
                  />
                )
              )}

              {workingLabel && <WorkingStatus label={workingLabel} />}
            </StickToBottom.Content>
            <ScrollToBottomButton />
          </StickToBottom>
          {/* Messages fade out under the header and above the composer
              rather than meeting a hard line. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-background to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-background to-transparent"
          />
        </div>
      )}

      <div className="shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className={cn(COLUMN, GUTTER)}>
          {error && (
            <p
              role="alert"
              className="mb-2 rounded-xl bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
            >
              Something went wrong sending that. Please try again in a moment.
            </p>
          )}
          <Composer
            placeholder={placeholder}
            busy={isStreaming}
            onSend={onSend}
            onStop={onStop}
          />
        </div>
      </div>
    </div>
  );
}

function AssistantMessage({
  message,
  complete,
}: {
  message: UIMessage;
  complete: boolean;
}) {
  const text = extractMessageText(message);
  const sources = useMemo(
    () => (complete ? extractCitationUrls(text) : []),
    [complete, text]
  );
  const [showSources, setShowSources] = useState(false);

  // A turn that is still searching has no words to show yet.
  if (!text) return null;

  return (
    <div className="is-assistant min-w-0 text-base">
      <Response>{text}</Response>
      {sources.length > 0 && (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setShowSources((v) => !v)}
            aria-expanded={showSources}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-secondary px-3.5 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            <span className="tabular-nums">
              {sources.length} {sources.length === 1 ? "source" : "sources"}
            </span>
            <ChevronDown
              className={cn(
                "size-3.5 transition-transform motion-reduce:transition-none",
                showSources && "rotate-180"
              )}
              aria-hidden="true"
            />
          </button>
          {showSources && <SourceList sources={sources} className="mt-4" />}
        </div>
      )}
    </div>
  );
}

/** A quiet one-line status shown while the agent works. */
function WorkingStatus({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-3 text-sm text-muted-foreground"
    >
      <span className="relative flex size-2" aria-hidden="true">
        <span className="absolute inline-flex size-full rounded-full bg-gold opacity-60 motion-safe:animate-ping" />
        <span className="relative inline-flex size-2 rounded-full bg-gold" />
      </span>
      {label}
    </div>
  );
}

function ScrollToBottomButton() {
  const { isAtBottom, scrollToBottom } = useStickToBottomContext();
  if (isAtBottom) return null;
  return (
    <button
      type="button"
      onClick={() => scrollToBottom()}
      aria-label="Scroll to latest message"
      className="absolute bottom-4 left-1/2 z-10 flex size-9 -translate-x-1/2 items-center justify-center rounded-full border bg-card text-muted-foreground shadow-md transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
    >
      <ArrowDown className="size-4" aria-hidden="true" />
    </button>
  );
}
