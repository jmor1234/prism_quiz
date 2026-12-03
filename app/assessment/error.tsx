"use client";

import { StatusScreen } from "@/components/status-screen";
import { primaryButtonClass } from "@/components/quiz/quiz-theme";

// Visitors here arrive from an ad, so this screen offers a retry and no
// link into the rest of the site.
export default function AssessmentError({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <StatusScreen
      homeHref={null}
      title="Something went wrong"
      message="This page hit an unexpected problem. Trying again usually fixes it."
    >
      <button type="button" onClick={reset} className={primaryButtonClass}>
        Try again
      </button>
    </StatusScreen>
  );
}
