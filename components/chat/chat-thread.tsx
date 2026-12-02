"use client";

import { useMemo, type MouseEvent, type ReactNode } from "react";
import { isToolUIPart, getToolName, type ChatStatus, type UIMessage } from "ai";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent } from "@/components/ai-elements/message";
import { Response } from "@/components/ai-elements/response";
import { ToolStatus } from "@/components/ai-elements/tool-status";
import {
  Sources,
  SourcesTrigger,
  SourcesContent,
  SourceList,
} from "@/components/ai-elements/sources";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputToolbar,
  PromptInputSubmit,
} from "@/components/ai-elements/prompt-input";
import { extractMessageText, extractCitationUrls } from "@/lib/message-utils";

const TOOL_LABELS: Record<string, string> = {
  search: "Searching the research…",
  read: "Reading a source…",
  extract_findings: "Analyzing a source…",
};

/**
 * The conversation itself: messages, the working status line, the sources
 * for the latest answer, and the composer. Shared by the post-quiz chat and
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

  const lastAssistant = useMemo(
    () => visibleMessages.findLast((m) => m.role === "assistant") ?? null,
    [visibleMessages]
  );

  const citationSources = useMemo(
    () =>
      lastAssistant
        ? extractCitationUrls(extractMessageText(lastAssistant))
        : [],
    [lastAssistant]
  );

  const handleClick = (e: MouseEvent) => {
    const href = (e.target as HTMLElement).closest("a")?.getAttribute("href");
    if (href) onLinkClick?.(href);
  };

  return (
    <>
      <Conversation className="flex-1">
        <ConversationContent
          className="mx-auto max-w-2xl px-4 py-6 sm:px-6"
          onClick={handleClick}
        >
          {visibleMessages.length === 0 && !isStreaming && emptyState}

          {visibleMessages.map((message) => (
            <Message key={message.id} from={message.role}>
              <MessageContent variant="flat">
                {message.parts.map((part, i) =>
                  part.type !== "text" ? null : message.role === "assistant" ? (
                    <Response key={i}>{part.text}</Response>
                  ) : (
                    <span key={i} className="whitespace-pre-wrap">
                      {part.text}
                    </span>
                  )
                )}
                {message.id === lastAssistant?.id &&
                  citationSources.length > 0 &&
                  !isStreaming && (
                    <div className="mt-3">
                      <Sources>
                        <SourcesTrigger count={citationSources.length} />
                        <SourcesContent>
                          <SourceList items={citationSources} />
                        </SourcesContent>
                      </Sources>
                    </div>
                  )}
              </MessageContent>
            </Message>
          ))}

          {workingLabel && <ToolStatus action={workingLabel} />}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      {error && (
        <div
          role="alert"
          className="bg-destructive/10 px-4 py-2 text-center text-sm text-destructive"
        >
          Something went wrong sending that. Please try again in a moment.
        </div>
      )}

      <div className="border-t bg-background px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-6">
        <div className="mx-auto max-w-2xl py-3">
          <PromptInput
            onSubmit={(msg) => {
              const text = msg.text?.trim();
              if (text) onSend(text);
            }}
            className="rounded-2xl border-input bg-card focus-within:border-gold"
          >
            <PromptInputTextarea
              aria-label="Message"
              placeholder={placeholder}
              data-status={status}
              autoComplete="off"
              className="px-4 pt-3.5 text-base"
            />
            <PromptInputToolbar className="justify-end p-2 pt-0">
              <PromptInputSubmit
                aria-label={
                  status === "streaming" ? "Stop generating" : "Send message"
                }
                status={status}
                onClick={status === "streaming" ? onStop : undefined}
                className="bg-gold text-[var(--quiz-text-on-gold)] hover:bg-[var(--quiz-gold-dark)]"
              />
            </PromptInputToolbar>
          </PromptInput>
        </div>
      </div>
    </>
  );
}
