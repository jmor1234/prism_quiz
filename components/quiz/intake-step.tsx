"use client";

import { useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { WizardShell } from "@/components/wizard-shell";
import {
  fieldClass,
  primaryButtonClass,
  ghostButtonClass,
} from "@/components/quiz/quiz-theme";
import { suggestEmailFix } from "@/lib/quiz/emailHints";
import type { VariantConfig } from "@/lib/quiz/types";

// Minimal RFC-ish email regex. Catches obvious garbage ("foo@bar"), permits
// the long tail of valid addresses. Server-side `z.string().email()` is the
// final word.
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface IntakeStepProps {
  config: VariantConfig;
  initialName: string;
  initialEmail: string;
  onSubmit: (intake: { name: string; email: string }) => void;
  onBack: () => void;
}

export function IntakeStep({
  config,
  initialName,
  initialEmail,
  onSubmit,
  onBack,
}: IntakeStepProps) {
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);

  const trimmedName = name.trim();
  const trimmedEmail = email.trim();
  const isValid =
    trimmedName.length > 0 && EMAIL_REGEX.test(trimmedEmail);

  // Only surface a suggestion once the input looks email-shaped; otherwise
  // every keystroke would flicker hints.
  const suggestion = useMemo(() => {
    if (!EMAIL_REGEX.test(trimmedEmail)) return null;
    return suggestEmailFix(trimmedEmail);
  }, [trimmedEmail]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValid) return;
    onSubmit({ name: trimmedName, email: trimmedEmail });
  }

  return (
    <WizardShell homeHref={config.slug === "prism-assessment" ? null : "/quiz"}>
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-6 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-300"
      >
        <div className="space-y-2 text-center">
          <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight sm:text-3xl">
            Before we start
          </h1>
          <p className="text-sm text-muted-foreground">
            We&apos;ll use this to follow up with you about your results.
          </p>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="intake-name" className="text-sm font-medium">
              {config.nameField.question}
            </label>
            <input
              id="intake-name"
              name="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={config.nameField.placeholder}
              autoComplete="name"
              autoFocus
              className={fieldClass}
            />
            {config.nameField.hint && (
              <p className="text-xs text-muted-foreground">
                {config.nameField.hint}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="intake-email" className="text-sm font-medium">
              {config.emailField?.question ?? "What's your email?"}
            </label>
            <input
              id="intake-email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={config.emailField?.placeholder ?? "you@example.com"}
              autoComplete="email"
              inputMode="email"
              spellCheck={false}
              className={fieldClass}
            />
            {suggestion ? (
              <p className="text-xs text-muted-foreground">
                Did you mean{" "}
                <button
                  type="button"
                  onClick={() => setEmail(suggestion)}
                  className="font-medium text-gold-ink underline underline-offset-2 hover:no-underline"
                >
                  {suggestion}
                </button>
                ?
              </p>
            ) : (
              config.emailField?.hint && (
                <p className="text-xs text-muted-foreground">
                  {config.emailField.hint}
                </p>
              )
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 pt-3">
          <button type="button" onClick={onBack} className={ghostButtonClass}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </button>
          <button
            type="submit"
            disabled={!isValid}
            className={cn(primaryButtonClass, "flex-1")}
          >
            Continue
          </button>
        </div>
      </form>
    </WizardShell>
  );
}
