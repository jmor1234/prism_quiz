"use client";

import type { FormEvent, ReactNode } from "react";
import Link from "next/link";
import { Loader2, LogOut, RefreshCw, Search, X } from "lucide-react";
import { Wordmark } from "@/components/site-header";
import { ModeToggle } from "@/components/ui/mode-toggle";
import { fieldClass, primaryButtonClass } from "@/components/quiz/quiz-theme";
import { cn } from "@/lib/utils";

// The pieces the three admin pages share: the frame with its section
// navigation, the sign-in screen, the search box and the list styling.

const SECTIONS = [
  { id: "quizzes", label: "Quizzes", href: "/admin/results" },
  { id: "assessments", label: "Cold assessments", href: "/admin/assessments" },
  { id: "partner", label: "Partner", href: "/admin/best-life-harbor" },
] as const;

export type AdminSection = (typeof SECTIONS)[number]["id"];

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold";

const iconButton = cn(
  "inline-flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground disabled:opacity-50",
  focusRing
);

/** Page frame: wordmark, the three sections, refresh and sign out. */
export function AdminFrame({
  section,
  toolbar,
  onRefresh,
  refreshing,
  onLogout,
  children,
}: {
  section: AdminSection;
  /** Search, filters and tabs for this section, shown above the list. */
  toolbar?: ReactNode;
  onRefresh: () => void;
  refreshing?: boolean;
  onLogout: () => void;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-background">
      <header className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-5">
          <span className="hidden shrink-0 sm:block">
            <Wordmark />
          </span>
          <nav aria-label="Admin sections" className="flex items-center gap-1">
            {SECTIONS.map((s) => (
              <Link
                key={s.id}
                href={s.href}
                aria-current={s.id === section ? "page" : undefined}
                className={cn(
                  "whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition-colors",
                  focusRing,
                  s.id === section
                    ? "bg-foreground/[0.07] font-medium text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {s.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            aria-label="Refresh"
            className={iconButton}
          >
            <RefreshCw
              className={cn("size-4", refreshing && "animate-spin")}
              aria-hidden="true"
            />
          </button>
          <ModeToggle />
          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign out"
            className={iconButton}
          >
            <LogOut className="size-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-24 pt-6 sm:px-6 sm:pt-10">
        {toolbar && (
          <div className="mb-6 flex flex-wrap items-center gap-3">{toolbar}</div>
        )}
        <div className="space-y-4">{children}</div>
      </main>
    </div>
  );
}

/** Sign-in screen shown until the admin password is accepted. */
export function AdminLogin({
  password,
  onPasswordChange,
  onSubmit,
  error,
  loading,
}: {
  password: string;
  onPasswordChange: (value: string) => void;
  onSubmit: () => void;
  error?: string | null;
  loading?: boolean;
}) {
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (password && !loading) onSubmit();
  };

  return (
    <div className="flex min-h-dvh flex-col quiz-background">
      <header className="flex h-14 items-center justify-between px-4 sm:px-6">
        <Wordmark />
        <ModeToggle />
      </header>
      <main className="flex flex-1 items-center justify-center px-6 pb-24">
        <form onSubmit={submit} className="w-full max-w-xs text-center">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight">
            Admin
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Enter the password to see submissions.
          </p>
          <input
            type="password"
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            placeholder="Password"
            aria-label="Password"
            autoFocus
            autoComplete="current-password"
            className={cn(fieldClass, "mt-8 rounded-full px-5 text-center")}
          />
          {error && (
            <p className="mt-3 text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={!password || loading}
            className={cn(primaryButtonClass, "mt-3 w-full")}
          >
            {loading && (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            )}
            {loading ? "Checking…" : "Sign in"}
          </button>
        </form>
      </main>
    </div>
  );
}

export function AdminSearch({
  value,
  onChange,
  busy,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  /** A search is running. */
  busy?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("relative w-full max-w-xs", className)}>
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search by name…"
        aria-label="Search submissions by name"
        className={cn(
          "h-10 w-full rounded-full border border-input bg-card pl-10 pr-10 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-gold"
        )}
      />
      {busy ? (
        <Loader2
          className="absolute right-3.5 top-1/2 size-4 -translate-y-1/2 animate-spin text-gold"
          aria-hidden="true"
        />
      ) : (
        value && (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label="Clear search"
            className={cn(
              "absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground",
              focusRing
            )}
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        )
      )}
    </div>
  );
}

/** Two or more views of one section, e.g. quiz results and conversations. */
export function AdminTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="flex items-center gap-0.5 rounded-full bg-muted p-1">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          aria-pressed={tab.id === value}
          className={cn(
            "rounded-full px-3.5 py-1.5 text-sm transition-colors",
            focusRing,
            tab.id === value
              ? "bg-card font-medium text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

/** One surface holding every row, separated by hairlines. */
export function AdminList({ children }: { children: ReactNode }) {
  return (
    <div className="divide-y divide-border/70 overflow-hidden rounded-2xl bg-card shadow-[0_1px_2px_rgb(61_50_37/0.04),0_12px_32px_-16px_rgb(61_50_37/0.12)] dark:shadow-none">
      {children}
    </div>
  );
}

/** The clickable line of a row. */
export const adminRowClass =
  "flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-foreground/[0.03]";

/** What a row opens to. */
export const adminDetailClass = "space-y-7 px-5 pb-7 pt-3 sm:px-12";

/** A block inside an opened row: a report, a transcript message. */
export const adminPanelClass = "rounded-xl bg-background p-5";

export const adminLabelClass =
  "text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground";

export function AdminEmpty({ children }: { children: ReactNode }) {
  return (
    <p className="py-16 text-center text-sm text-muted-foreground">{children}</p>
  );
}

/** Shown for a moment while a saved password is checked. */
export function AdminChecking() {
  return (
    <div
      className="flex min-h-dvh items-center justify-center bg-background"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="size-6 animate-spin text-gold" aria-hidden="true" />
      <span className="sr-only">Checking your sign-in…</span>
    </div>
  );
}

export function AdminError({ children }: { children: ReactNode }) {
  return (
    <div
      className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive"
      role="alert"
    >
      {children}
    </div>
  );
}

/** Under a list: the button for the next page, and how many are showing. */
export function AdminListFooter({
  onLoadMore,
  loadingMore,
  children,
}: {
  /** Omit when there is no next page. */
  onLoadMore?: () => void;
  loadingMore?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="space-y-4 pt-2 text-center">
      {onLoadMore && (
        <button
          type="button"
          onClick={onLoadMore}
          disabled={loadingMore}
          className={cn(
            "inline-flex h-10 items-center gap-2 rounded-full border border-input bg-card px-6 text-sm font-medium transition-colors hover:border-gold disabled:opacity-60",
            focusRing
          )}
        >
          {loadingMore && (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          )}
          {loadingMore ? "Loading…" : "Load more"}
        </button>
      )}
      <p className="text-sm text-muted-foreground">{children}</p>
    </div>
  );
}
