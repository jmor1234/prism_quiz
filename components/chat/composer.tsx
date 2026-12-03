"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp, Square } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The message box: one line that grows with the text, with the send button
 * inside it. While a reply is on its way the button stops it instead, and
 * the next message can already be typed.
 */
export function Composer({
  placeholder,
  busy,
  onSend,
  onStop,
}: {
  placeholder: string;
  /** A reply is being generated. */
  busy: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
}) {
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const canSend = !busy && text.trim().length > 0;

  // Start with the cursor in the box where there is a keyboard. On a touch
  // screen this would pop the on-screen keyboard over the page.
  useEffect(() => {
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      ref.current?.focus({ preventScroll: true });
    }
  }, []);

  // Grow with the text in browsers without `field-sizing: content`.
  useEffect(() => {
    const el = ref.current;
    if (!el || CSS.supports("field-sizing: content")) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (!canSend) return;
    onSend(text.trim());
    setText("");
  };

  return (
    <form
      onSubmit={submit}
      className="flex items-end rounded-[1.75rem] border border-input bg-card shadow-[0_1px_2px_rgb(0_0_0/0.04),0_8px_24px_-12px_rgb(0_0_0/0.12)] transition-colors focus-within:border-gold/70"
    >
      <textarea
        ref={ref}
        name="message"
        rows={1}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
        aria-label="Message"
        placeholder={placeholder}
        autoComplete="off"
        className="field-sizing-content max-h-[40svh] min-w-0 flex-1 resize-none bg-transparent py-4 pl-5 pr-2 text-base leading-6 outline-none placeholder:text-muted-foreground"
      />
      {busy ? (
        <button
          type="button"
          onClick={onStop}
          aria-label="Stop generating"
          className="m-2 flex size-10 shrink-0 items-center justify-center rounded-full bg-foreground text-background transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-card"
        >
          <Square className="size-3.5 fill-current" aria-hidden="true" />
        </button>
      ) : (
        <button
          type="submit"
          disabled={!canSend}
          aria-label="Send message"
          className={cn(
            "m-2 flex size-10 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-card",
            canSend
              ? "bg-gold text-[var(--quiz-text-on-gold)] hover:bg-[var(--quiz-gold-dark)]"
              : "bg-muted text-muted-foreground"
          )}
        >
          <ArrowUp className="size-5" aria-hidden="true" />
        </button>
      )}
    </form>
  );
}
