"use client";

// Admin for the partner assessment (/quiz/prism-assessment). It reads from its
// own storage, separate from the condition quizzes, and shows each visitor's
// name, email and the partner link they came from.

import { useState, useEffect, useCallback } from "react";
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
} from "@/components/admin/admin-ui";
import { SubmissionRow, type QuizEntry } from "@/components/admin/submission";

type AuthState = "checking" | "unauthenticated" | "authenticated";

export default function BestLifeHarborAdminPage() {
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

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const fetchResults = useCallback(
    async (key: string, options?: { cursor?: string; search?: string }) => {
      const { cursor, search } = options ?? {};
      const isLoadMore = !!cursor;
      const isSearch = !!search;

      if (isSearch) setIsSearching(true);
      else if (isLoadMore) setIsLoadingMore(true);
      else setIsLoading(true);
      setError(null);

      try {
        const url = new URL("/api/admin/best-life-harbor", window.location.origin);
        if (search) url.searchParams.set("search", search);
        else if (cursor) url.searchParams.set("cursor", cursor);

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

        if (isLoadMore) setEntries((prev) => [...prev, ...data.entries]);
        else setEntries(data.entries);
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
    },
    []
  );

  useEffect(() => {
    const savedPassword = sessionStorage.getItem("admin_password");
    if (savedPassword) {
      setPassword(savedPassword);
      setAuthState("authenticated");
    } else {
      setAuthState("unauthenticated");
    }
  }, []);

  useEffect(() => {
    if (authState !== "authenticated") return;
    const savedPassword = sessionStorage.getItem("admin_password");
    if (!savedPassword) return;

    if (debouncedSearch) {
      fetchResults(savedPassword, { search: debouncedSearch });
    } else {
      fetchResults(savedPassword);
    }
  }, [debouncedSearch, authState, fetchResults]);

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
      if (debouncedSearch) fetchResults(savedPassword, { search: debouncedSearch });
      else fetchResults(savedPassword);
    }
  };

  const handleClearSearch = () => {
    setSearchQuery("");
    setDebouncedSearch("");
  };

  const handleLoadMore = () => {
    const savedPassword = sessionStorage.getItem("admin_password");
    if (savedPassword && nextCursor) {
      fetchResults(savedPassword, { cursor: nextCursor });
    }
  };

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleGenerateSummary = async (quizId: string) => {
    const savedPassword = sessionStorage.getItem("admin_password");
    if (!savedPassword) return;

    setSummarizingId(quizId);
    setError(null);

    try {
      const response = await fetch("/api/admin/best-life-harbor/summary", {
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
      const response = await fetch("/api/admin/best-life-harbor/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...adminHeaders(savedPassword) },
        body: JSON.stringify({ quizId }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to generate PDF");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const contentDisposition = response.headers.get("Content-Disposition");
      const filenameMatch = contentDisposition?.match(/filename="(.+)"/);
      a.download = filenameMatch?.[1] || `bestlife-${quizId.slice(0, 8)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF download failed");
    } finally {
      setDownloadingId(null);
    }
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
      section="partner"
      onRefresh={handleRefresh}
      refreshing={isLoading || isSearching}
      onLogout={handleLogout}
      toolbar={
        <AdminSearch
          value={searchQuery}
          onChange={(v) => (v ? setSearchQuery(v) : handleClearSearch())}
          busy={isSearching}
        />
      }
    >
      {error && <AdminError>{error}</AdminError>}

      {entries.length === 0 && !isLoading && !isSearching && (
        <AdminEmpty>
          {debouncedSearch
            ? `No submissions found for "${debouncedSearch}"`
            : "No partner assessment submissions yet"}
        </AdminEmpty>
      )}

      {entries.length > 0 && (
        <>
          <AdminList>
            {entries.map((entry) => (
              <SubmissionRow
                key={entry.id}
                entry={entry}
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
    </AdminFrame>
  );
}
