"use client";

import { cn } from "@/lib/utils";
import { primaryButtonClass } from "@/components/quiz/quiz-theme";

export function IntroScreen({ onStart }: { onStart: () => void }) {
  return (
    <div className="mx-auto max-w-md text-center">
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold leading-tight tracking-tight text-balance sm:text-4xl">
        Your Symptoms Tell a Deeper Story
      </h1>
      <p className="mt-5 text-lg leading-relaxed text-muted-foreground text-pretty">
        Most health struggles aren&apos;t isolated problems. They connect
        through your body&apos;s deeper systems. Answer a few questions and
        we&apos;ll show you the patterns most approaches miss and how
        we&apos;ll be able to build a protocol to help.
      </p>
      <p className="mt-6 text-sm text-muted-foreground">5 questions</p>
      <button
        type="button"
        onClick={onStart}
        className={cn(primaryButtonClass, "mt-8 w-full sm:w-auto sm:px-10")}
      >
        Get Started
      </button>
    </div>
  );
}
