"use client";

// Admin for the condition quizzes and the standalone chat: every submission
// with its answers, assessment and what the visitor did next, and every chat
// conversation with its transcript.

import { useState, useEffect, useCallback, useRef } from "react";
import { Calendar, ChevronRight, MessagesSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import { getAllVariants } from "@/lib/quiz/variants";
import { adminHeaders } from "@/lib/adminFetch";
import {
  AdminChecking,
  AdminEmpty,
  AdminError,
  AdminFrame,
  AdminList,
  AdminListFooter,
  AdminLogin,
  AdminSearch,
  AdminTabs,
  adminDetailClass,
  adminRowClass,
} from "@/components/admin/admin-ui";
import {
  Badge,
  ConversationSummary,
  SubmissionRow,
  Transcript,
  formatDate,
  type QuizEntry,
  type SerializedMessage,
} from "@/components/admin/submission";

interface ChatSession {
  threadId: string;
  conversation: SerializedMessage[] | null;
  summary: string | null;
  events: { type: string; source: string; timestamp: string }[];
  createdAt: string;
  updatedAt: string;
}

type AdminTab = "quiz" | "chat";
type AuthState = "checking" | "unauthenticated" | "authenticated";

export default function AdminResultsPage() {
  const [authState, setAuthState] = useState<AuthState>("checking");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [entries, setEntries] = useState<QuizEntry[]>([]);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [summarizingId, setSummarizingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState("");
  const [activeTab, setActiveTab] = useState<AdminTab>("quiz");
  const [chatSessions, setChatSessions] = useState<ChatSession[]>([]);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [expandedChatIds, setExpandedChatIds] = useState<Set<string>>(new Set());
  const [chatSummarizingId, setChatSummarizingId] = useState<string | null>(null);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const fetchResults = useCallback(async (key: string, options?: { cursor?: string; search?: string; variant?: string }) => {
    const { cursor, search, variant } = options ?? {};
    const isLoadMore = !!cursor;
    const isSearch = !!search;

    if (isSearch) {
      setIsSearching(true);
    } else if (isLoadMore) {
      setIsLoadingMore(true);
    } else {
      setIsLoading(true);
    }
    setError(null);

    try {
      const url = new URL("/api/admin/results", window.location.origin);
      if (variant) {
        url.searchParams.set("variant", variant);
      }
      if (search) {
        url.searchParams.set("search", search);
      } else if (cursor) {
        url.searchParams.set("cursor", cursor);
      }

      const res = await fetch(url.toString(), { headers: adminHeaders(key) });

      if (res.status === 401) {
        sessionStorage.removeItem("admin_password");
        setAuthState("unauthenticated");
        setError("Invalid password");
        setPassword("");
        return;
      }

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to fetch results");
      }

      const data = await res.json();

      if (isLoadMore) {
        setEntries((prev) => [...prev, ...data.entries]);
      } else {
        setEntries(data.entries);
      }
      setNextCursor(data.nextCursor);
      sessionStorage.setItem("admin_password", key);
      setAuthState("authenticated");
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
      setIsSearching(false);
    }
  }, []);

  // Check for saved password on mount
  useEffect(() => {
    const savedPassword = sessionStorage.getItem("admin_password");
    if (savedPassword) {
      setPassword(savedPassword);
      // Don't fetch here — the search/filter effect handles it once authState changes
      setAuthState("authenticated");
    } else {
      setAuthState("unauthenticated");
    }
  }, []);

  // Trigger search/filter when debounced search or variant changes
  useEffect(() => {
    if (authState !== "authenticated") return;
    const savedPassword = sessionStorage.getItem("admin_password");
    if (!savedPassword) return;

    const variant = selectedVariant || undefined;

    if (debouncedSearch) {
      fetchResults(savedPassword, { search: debouncedSearch, variant });
    } else {
      fetchResults(savedPassword, { variant });
    }
  }, [debouncedSearch, selectedVariant, authState, fetchResults]);

  const handleLogin = () => fetchResults(password);

  const handleLogout = () => {
    sessionStorage.removeItem("admin_password");
    setPassword("");
    setEntries([]);
    setExpandedIds(new Set());
    setAuthState("unauthenticated");
  };

  const handleRefresh = () => {
    const savedPassword = sessionStorage.getItem("admin_password");
    if (savedPassword) {
      setNextCursor(null);
      const variant = selectedVariant || undefined;
      if (debouncedSearch) {
        fetchResults(savedPassword, { search: debouncedSearch, variant });
      } else {
        fetchResults(savedPassword, { variant });
      }
    }
  };

  const handleClearSearch = () => {
    setSearchQuery("");
    setDebouncedSearch("");
  };

  const handleLoadMore = () => {
    const savedPassword = sessionStorage.getItem("admin_password");
    if (savedPassword && nextCursor) {
      fetchResults(savedPassword, { cursor: nextCursor, variant: selectedVariant || undefined });
    }
  };

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleGenerateSummary = async (quizId: string) => {
    const savedPassword = sessionStorage.getItem("admin_password");
    if (!savedPassword) return;

    setSummarizingId(quizId);
    setError(null);

    try {
      const response = await fetch("/api/admin/results/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...adminHeaders(savedPassword) },
        body: JSON.stringify({ quizId }),
      });

      if (response.status === 401) {
        sessionStorage.removeItem("admin_password");
        setAuthState("unauthenticated");
        return;
      }

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to generate summary");
      }

      const { summary } = await response.json();

      // Update the entry's engagement in local state
      setEntries((prev) =>
        prev.map((e) =>
          e.id === quizId && e.engagement
            ? { ...e, engagement: { ...e.engagement, summary } }
            : e
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Summary generation failed");
    } finally {
      setSummarizingId(null);
    }
  };

  const handleDownloadPdf = async (quizId: string) => {
    const savedPassword = sessionStorage.getItem("admin_password");
    if (!savedPassword) return;

    setDownloadingId(quizId);
    setError(null);

    try {
      const response = await fetch("/api/admin/results/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...adminHeaders(savedPassword) },
        body: JSON.stringify({ quizId }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to generate PDF");
      }

      // Trigger download
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      // Extract filename from Content-Disposition header or use default
      const contentDisposition = response.headers.get("Content-Disposition");
      const filenameMatch = contentDisposition?.match(/filename="(.+)"/);
      a.download = filenameMatch?.[1] || `quiz-${quizId.slice(0, 8)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF download failed");
    } finally {
      setDownloadingId(null);
    }
  };

  const fetchChatSessions = useCallback(async (key: string) => {
    setIsChatLoading(true);
    setError(null);
    try {
      const url = new URL("/api/admin/chats", window.location.origin);
      const res = await fetch(url.toString(), { headers: adminHeaders(key) });
      if (res.status === 401) {
        sessionStorage.removeItem("admin_password");
        setAuthState("unauthenticated");
        return;
      }
      if (!res.ok) throw new Error("Failed to fetch chat sessions");
      const data = await res.json();
      setChatSessions(data.sessions);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load conversations");
    } finally {
      setIsChatLoading(false);
    }
  }, []);

  const chatFetchedRef = useRef(false);

  // Fetch chat sessions when switching to chat tab
  useEffect(() => {
    if (activeTab !== "chat" || authState !== "authenticated") return;
    if (chatFetchedRef.current) return;
    const savedPassword = sessionStorage.getItem("admin_password");
    if (!savedPassword) return;
    chatFetchedRef.current = true;
    fetchChatSessions(savedPassword);
  }, [activeTab, authState, fetchChatSessions]);

  const handleGenerateChatSummary = async (threadId: string) => {
    const savedPassword = sessionStorage.getItem("admin_password");
    if (!savedPassword) return;

    setChatSummarizingId(threadId);
    setError(null);

    try {
      const response = await fetch("/api/admin/chats/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...adminHeaders(savedPassword) },
        body: JSON.stringify({ threadId }),
      });

      if (response.status === 401) {
        sessionStorage.removeItem("admin_password");
        setAuthState("unauthenticated");
        return;
      }

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to generate summary");
      }

      const { summary } = await response.json();
      setChatSessions((prev) =>
        prev.map((s) =>
          s.threadId === threadId ? { ...s, summary } : s
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Summary generation failed");
    } finally {
      setChatSummarizingId(null);
    }
  };

  const toggleChatExpanded = (id: string) => {
    setExpandedChatIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  if (authState === "checking") return <AdminChecking />;

  if (authState === "unauthenticated") {
    return (
      <AdminLogin
        password={password}
        onPasswordChange={setPassword}
        onSubmit={handleLogin}
        error={error}
        loading={isLoading}
      />
    );
  }

  return (
    <AdminFrame
      section="quizzes"
      onRefresh={
        activeTab === "quiz"
          ? handleRefresh
          : () => {
              const savedPassword = sessionStorage.getItem("admin_password");
              if (savedPassword) fetchChatSessions(savedPassword);
            }
      }
      refreshing={isLoading || isSearching || isChatLoading}
      onLogout={handleLogout}
      toolbar={
        <>
          <AdminTabs
            tabs={[
              { id: "quiz", label: "Quiz results" },
              { id: "chat", label: "Conversations" },
            ]}
            value={activeTab}
            onChange={setActiveTab}
          />
          {activeTab === "quiz" && (
            <>
              <AdminSearch
                value={searchQuery}
                onChange={(v) => (v ? setSearchQuery(v) : handleClearSearch())}
                busy={isSearching}
                className="sm:ml-auto"
              />
              <select
                value={selectedVariant}
                onChange={(e) => setSelectedVariant(e.target.value)}
                aria-label="Filter by quiz"
                className="h-10 rounded-full border border-input bg-card px-4 text-sm outline-none transition-colors focus-visible:border-gold"
              >
                <option value="">All quizzes</option>
                {getAllVariants()
                  .filter((v) => !v.hidden)
                  .map((v) => (
                    <option key={v.slug} value={v.slug}>
                      {v.name.replace(/ Assessment$/, "")}
                    </option>
                  ))}
              </select>
            </>
          )}
        </>
      }
    >
      {error && <AdminError>{error}</AdminError>}

      {activeTab === "chat" && (
        <>
          {!isChatLoading && chatSessions.length === 0 && (
            <AdminEmpty>No standalone conversations yet</AdminEmpty>
          )}

          {chatSessions.length > 0 && (
            <AdminList>
              {chatSessions.map((session) => {
                const isExpanded = expandedChatIds.has(session.threadId);
                const conversation = session.conversation ?? [];
                const preview =
                  conversation.find((m) => m.role === "user")?.text.slice(0, 100) ??
                  "No messages";

                return (
                  <div key={session.threadId}>
                    <button
                      type="button"
                      onClick={() => toggleChatExpanded(session.threadId)}
                      aria-expanded={isExpanded}
                      className={cn(
                        adminRowClass,
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold"
                      )}
                    >
                      <ChevronRight
                        className={cn(
                          "size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none",
                          isExpanded && "rotate-90"
                        )}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1 truncate text-[15px]">
                        {preview}
                      </span>
                      <span className="hidden items-center gap-1.5 md:flex">
                        {session.events.some((e) => e.type === "booking_click") && (
                          <Badge tone="booking">
                            <Calendar className="size-3" aria-hidden="true" />
                            Booking clicked
                          </Badge>
                        )}
                        <Badge tone="chat">
                          <MessagesSquare className="size-3" aria-hidden="true" />
                          {conversation.length} msgs
                        </Badge>
                      </span>
                      <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                        {formatDate(session.createdAt)}
                      </span>
                    </button>

                    {isExpanded && conversation.length > 0 && (
                      <div className={adminDetailClass}>
                        <ConversationSummary
                          summary={session.summary}
                          onGenerate={() => handleGenerateChatSummary(session.threadId)}
                          generating={chatSummarizingId === session.threadId}
                        />
                        <Transcript messages={conversation} />
                      </div>
                    )}
                  </div>
                );
              })}
            </AdminList>
          )}
        </>
      )}

      {activeTab === "quiz" && (
        <>
          {entries.length === 0 && !isLoading && !isSearching && (
            <AdminEmpty>
              {debouncedSearch
                ? `No submissions found for "${debouncedSearch}"`
                : "No quiz submissions yet"}
            </AdminEmpty>
          )}

          {entries.length > 0 && (
            <>
              <AdminList>
                {entries.map((entry) => (
                  <SubmissionRow
                    key={entry.id}
                    entry={entry}
                    showVariant
                    isExpanded={expandedIds.has(entry.id)}
                    onToggle={() => toggleExpanded(entry.id)}
                    onDownload={() => handleDownloadPdf(entry.id)}
                    isDownloading={downloadingId === entry.id}
                    onGenerateSummary={() => handleGenerateSummary(entry.id)}
                    isSummarizing={summarizingId === entry.id}
                  />
                ))}
              </AdminList>
              <AdminListFooter
                onLoadMore={nextCursor && !debouncedSearch ? handleLoadMore : undefined}
                loadingMore={isLoadingMore}
              >
                {debouncedSearch
                  ? `Found ${entries.length} result${entries.length === 1 ? "" : "s"} for "${debouncedSearch}"`
                  : `Showing ${entries.length} result${entries.length === 1 ? "" : "s"}${!nextCursor ? " (all loaded)" : ""}`}
              </AdminListFooter>
            </>
          )}
        </>
      )}
    </AdminFrame>
  );
}
