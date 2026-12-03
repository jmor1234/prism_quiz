"use client";

import { useEffect } from "react";
import Link from "next/link";
import { StatusScreen } from "@/components/status-screen";
import {
  ghostButtonClass,
  primaryButtonClass,
} from "@/components/quiz/quiz-theme";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Application error:", error);
  }, [error]);

  return (
    <StatusScreen
      title="Something went wrong"
      message="This page hit an unexpected problem. Trying again usually fixes it."
    >
      <button type="button" onClick={reset} className={primaryButtonClass}>
        Try again
      </button>
      <Link href="/quiz" className={ghostButtonClass}>
        Back to assessments
      </Link>
    </StatusScreen>
  );
}
