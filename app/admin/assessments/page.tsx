"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { ChevronRight, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { adminHeaders } from "@/lib/adminFetch";
import {
  AdminEmpty,
  AdminFrame,
  AdminList,
  AdminLogin,
  AdminSearch,
  adminDetailClass,
  adminLabelClass,
  adminPanelClass,
  adminRowClass,
} from "@/components/admin/admin-ui";
import { Response } from "@/components/ai-elements/response";
import type { IntakeStep } from "@/app/api/assessment/types";
import { ASSESSMENT_QUESTIONS } from "@/components/assessment/use-assessment-wizard";

// --- Types ---

interface AssessmentEngagement {
  assessmentId: string;
  events: { type: string; timestamp: string }[];
  updatedAt: string;
}

interface AssessmentEntry {
  id: string;
  createdAt: string;
  name: string;
  steps: IntakeStep[];
  report: string;
  engagement: AssessmentEngagement | null;
}

type AuthState = "checking" | "unauthenticated" | "authenticated";

// --- Helpers ---

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function shortId(id: string): string {
  return id.slice(0, 8);
}

function bookingClickCount(engagement: AssessmentEngagement | null): number {
  if (!engagement) return 0;
  return engagement.events.filter((e) => e.type === "booking_click").length;
}

// Build a lookup: question text → { value → label }
const optionLabelMap = new Map<string, Map<string, string>>();
for (const q of ASSESSMENT_QUESTIONS) {
  const valueToLabel = new Map<string, string>();
  for (const opt of q.options) {
    valueToLabel.set(opt.value, opt.label);
  }
  optionLabelMap.set(q.question, valueToLabel);
}

function resolveOptionLabel(question: string, value: string): string {
  return optionLabelMap.get(question)?.get(value) ?? value;
}

// --- Components ---

function IntakeStepsDisplay({ steps }: { steps: IntakeStep[] }) {
  const hasContent = steps.some((s) => s.question !== "[transition]");

  if (!hasContent) {
    return (
      <p className="text-sm text-muted-foreground italic">
        No intake data available
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {steps.map((step, i) => {
        if (step.question === "[transition]") {
          const continued = step.selectedOptions.includes("continue");
          return (
            <div
              key={i}
              className="space-y-2 rounded-xl bg-background p-4"
            >
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "inline-block px-2 py-0.5 text-xs rounded-full font-medium",
                    continued
                      ? "bg-green-500/10 text-green-700 dark:text-green-400"
                      : "bg-orange-500/10 text-orange-700 dark:text-orange-400"
                  )}
                >
                  {continued ? "Continued for deeper questions" : "Skipped to assessment"}
                </span>
              </div>
              {step.freeText.trim() && (
                <p className="border-l-2 border-gold/50 pl-3 text-sm italic text-muted-foreground">
                  {step.freeText}
                </p>
              )}
            </div>
          );
        }

        return (
          <div key={i} className="space-y-1.5">
            <p className="text-sm font-medium text-foreground">
              {step.question}
            </p>
            {step.selectedOptions.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {step.selectedOptions.map((opt) => (
                  <span
                    key={opt}
                    className="inline-block rounded-full bg-gold/15 px-2.5 py-0.5 text-xs text-gold-ink"
                  >
                    {resolveOptionLabel(step.question, opt)}
                  </span>
                ))}
              </div>
            )}
            {step.freeText.trim() && (
              <p className="text-sm text-muted-foreground pl-3 border-l-2 border-border">
                {step.freeText}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function EntryRow({ entry }: { entry: AssessmentEntry }) {
  const [expanded, setExpanded] = useState(false);
  const clicks = bookingClickCount(entry.engagement);

  return (
    <div>
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        className={adminRowClass}
      >
        <ChevronRight
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none",
            expanded && "rotate-90"
          )}
          aria-hidden="true"
        />

        <span
          className={cn(
            "flex-1 truncate text-[15px]",
            entry.name ? "font-medium" : "text-muted-foreground"
          )}
        >
          {entry.name || "Anonymous"}
        </span>

        {clicks > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-green-500/10 px-2.5 py-0.5 text-xs text-green-700 dark:text-green-400">
            <ExternalLink className="size-3" aria-hidden="true" />
            Clicked to landing page
          </span>
        )}

        <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
          {formatDate(entry.createdAt)}
        </span>

        <span className="hidden shrink-0 font-mono text-xs text-muted-foreground sm:inline">
          {shortId(entry.id)}
        </span>
      </button>

      {expanded && (
        <div className={adminDetailClass}>
          <section className="space-y-3">
            <h3 className={adminLabelClass}>Intake responses</h3>
            <IntakeStepsDisplay steps={entry.steps} />
          </section>

          <section className="space-y-3">
            <h3 className={adminLabelClass}>Assessment report</h3>
            {entry.report ? (
              <div className={adminPanelClass}>
                <Response variant="report">{entry.report}</Response>
              </div>
            ) : (
              <p className="text-sm italic text-muted-foreground">
                No report generated
              </p>
            )}
          </section>

          {entry.engagement && entry.engagement.events.length > 0 && (
            <section className="space-y-3">
              <h3 className={adminLabelClass}>Engagement</h3>
              <div className="space-y-1">
                {entry.engagement.events.map((event, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-2 text-xs text-muted-foreground"
                  >
                    <ExternalLink className="size-3" aria-hidden="true" />
                    <span>{event.type === "pdf_download" ? "PDF download" : "Booking click"}</span>
                    <span>{formatDate(event.timestamp)}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

// --- Main Page ---

export default function AdminAssessmentsPage() {
  const [authState, setAuthState] = useState<AuthState>("checking");
  const [password, setPassword] = useState("");
  const [entries, setEntries] = useState<AssessmentEntry[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const getKey = useCallback(() => {
    if (typeof window === "undefined") return "";
    return sessionStorage.getItem("admin_password") ?? "";
  }, []);

  const fetchEntries = useCallback(
    async (cursor?: string, search?: string) => {
      setLoading(true);
      setError(null);

      try {
        const key = getKey();
        const params = new URLSearchParams({ limit: "50" });
        if (search) params.set("search", search);
        if (cursor) params.set("cursor", cursor);

        const res = await fetch(`/api/admin/assessments?${params}`, {
          headers: adminHeaders(key),
        });

        if (res.status === 401) {
          sessionStorage.removeItem("admin_password");
          setAuthState("unauthenticated");
          return;
        }

        if (!res.ok) throw new Error("Failed to fetch");

        const data = await res.json();

        if (cursor) {
          setEntries((prev) => [...prev, ...data.entries]);
        } else {
          setEntries(data.entries);
        }
        setNextCursor(data.nextCursor);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to fetch assessments"
        );
      } finally {
        setLoading(false);
      }
    },
    [getKey]
  );

  // Auth check on mount
  useEffect(() => {
    const stored = sessionStorage.getItem("admin_password");
    if (stored) {
      setAuthState("authenticated");
    } else {
      setAuthState("unauthenticated");
    }
  }, []);

  // Fetch on auth
  useEffect(() => {
    if (authState === "authenticated") {
      fetchEntries();
    }
  }, [authState, fetchEntries]);

  // Debounced search
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setActiveSearch(searchInput);
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchInput]);

  // Re-fetch on search change
  useEffect(() => {
    if (authState === "authenticated") {
      fetchEntries(undefined, activeSearch || undefined);
    }
  }, [activeSearch, authState, fetchEntries]);

  const handleLogin = () => {
    sessionStorage.setItem("admin_password", password);
    setAuthState("authenticated");
  };

  const handleLogout = () => {
    sessionStorage.removeItem("admin_password");
    setAuthState("unauthenticated");
    setEntries([]);
    setPassword("");
  };

  const handleRefresh = () => {
    setSearchInput("");
    setActiveSearch("");
    fetchEntries();
  };

  // --- Auth screen ---

  if (authState === "checking") {
    return <div className="min-h-screen bg-background" />;
  }

  if (authState === "unauthenticated") {
    return (
      <AdminLogin
        password={password}
        onPasswordChange={setPassword}
        onSubmit={handleLogin}
      />
    );
  }

  // --- Main view ---

  return (
    <AdminFrame
      section="assessments"
      onRefresh={handleRefresh}
      refreshing={loading}
      onLogout={handleLogout}
      toolbar={
        <AdminSearch
          value={searchInput}
          onChange={setSearchInput}
          busy={loading && !!activeSearch}
        />
      }
    >
      {error && (
        <div
          className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive"
          role="alert"
        >
          {error}
        </div>
      )}

      {entries.length > 0 && (
        <AdminList>
          {entries.map((entry) => (
            <EntryRow key={entry.id} entry={entry} />
          ))}
        </AdminList>
      )}

      {!loading && entries.length === 0 && (
        <AdminEmpty>
          {activeSearch
            ? `No submissions found for "${activeSearch}"`
            : "No assessment submissions yet"}
        </AdminEmpty>
      )}

      {nextCursor && !activeSearch && (
        <div className="text-center">
          <button
            type="button"
            onClick={() => fetchEntries(nextCursor)}
            disabled={loading}
            className="h-10 rounded-full border border-input bg-card px-6 text-sm font-medium transition-colors hover:border-gold disabled:opacity-50"
          >
            {loading ? "Loading…" : "Load more"}
          </button>
        </div>
      )}

      {entries.length > 0 && (
        <p className="text-center text-sm text-muted-foreground">
          {activeSearch
            ? `Found ${entries.length} result${entries.length !== 1 ? "s" : ""} for "${activeSearch}"`
            : `Showing ${entries.length} submission${entries.length !== 1 ? "s" : ""}${!nextCursor ? " (all loaded)" : ""}`}
        </p>
      )}
    </AdminFrame>
  );
}
