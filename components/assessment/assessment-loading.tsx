"use client";

import { GeneratingScreen } from "@/components/generating-screen";

const STAGES = [
  "Reading your answers",
  "Connecting the patterns",
  "Writing your assessment",
];

export function AssessmentLoading() {
  return (
    <GeneratingScreen
      stages={STAGES}
      intervalMs={5000}
      estimate="This usually takes about 15 seconds."
      homeHref={null}
    />
  );
}
