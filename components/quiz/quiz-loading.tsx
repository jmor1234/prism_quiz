"use client";

import { GeneratingScreen } from "@/components/generating-screen";

const STAGES = [
  "Reading your answers",
  "Searching the research",
  "Connecting the patterns",
  "Writing your assessment",
];

export function QuizLoading({ homeHref }: { homeHref?: string | null }) {
  return (
    <GeneratingScreen
      stages={STAGES}
      intervalMs={7000}
      estimate="This usually takes 20 to 40 seconds. Please keep this page open."
      homeHref={homeHref}
    />
  );
}
