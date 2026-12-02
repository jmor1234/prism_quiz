// components/quiz/quiz-theme.ts
// Shared styling for the quiz and assessment UI

import { cn } from "@/lib/utils";

export const ACCENT = {
  base: "bg-[var(--quiz-gold)] hover:bg-[var(--quiz-gold-dark)] border-[var(--quiz-gold)]",
  light:
    "bg-[var(--quiz-gold)]/80 hover:bg-[var(--quiz-gold)] border-[var(--quiz-gold)]/80",
  text: "text-[var(--quiz-text-on-gold)]",
  ring: "ring-[var(--quiz-gold)]/20",
};

export const questionClass =
  "text-2xl sm:text-[1.75rem] font-bold text-center leading-snug text-balance quiz-question";

export const hintClass = "text-muted-foreground text-center text-sm text-pretty";

export const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/**
 * Answer option. One definition for every question type so a selected answer
 * looks the same everywhere: gold fill when chosen, a quiet outlined pill
 * otherwise.
 */
export function chipClass(selected: boolean, size: "md" | "lg" = "md") {
  return cn(
    "!rounded-full border font-medium",
    "transition-[border-color,background-color,box-shadow] duration-150 ease-out",
    focusRing,
    size === "lg"
      ? "h-14 min-w-28 px-8 text-base"
      : "min-h-12 px-5 py-2.5 text-[15px]",
    selected
      ? cn(
          "border-gold bg-gold shadow-sm hover:bg-[var(--quiz-gold-dark)]",
          ACCENT.text,
          // Yes/No answers are Radix toggles, whose own "on" and hover colors
          // would otherwise win over the gold.
          "data-[state=on]:bg-gold data-[state=on]:text-[var(--quiz-text-on-gold)]",
          "hover:text-[var(--quiz-text-on-gold)]"
        )
      : "border-input bg-card text-foreground hover:border-gold hover:bg-gold/10 hover:text-foreground"
  );
}

/** Single-line and multi-line text fields inside a question. */
export const fieldClass = cn(
  "w-full rounded-xl border border-input bg-card px-4 py-3 text-base",
  "placeholder:text-muted-foreground",
  "transition-[border-color,box-shadow] duration-150",
  "focus:outline-none focus-visible:border-gold focus-visible:ring-2 focus-visible:ring-gold/40"
);

/** Primary action: gold when available, a visible but inert shape when not. */
export const primaryButtonClass = cn(
  "inline-flex h-14 items-center justify-center gap-2 rounded-xl px-6",
  "text-base font-semibold",
  "transition-[background-color,box-shadow] duration-150",
  focusRing,
  "bg-gold text-[var(--quiz-text-on-gold)] shadow-sm hover:bg-[var(--quiz-gold-dark)] hover:shadow-md",
  "disabled:cursor-not-allowed disabled:border disabled:border-input disabled:bg-muted disabled:text-muted-foreground disabled:shadow-none"
);

export const secondaryButtonClass = cn(
  "inline-flex h-14 items-center justify-center gap-2 rounded-xl border border-input bg-card px-5",
  "text-base font-medium text-foreground",
  "transition-[border-color,background-color] duration-150 hover:border-gold hover:bg-gold/10",
  focusRing
);
