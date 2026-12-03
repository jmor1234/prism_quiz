"use client";

import { QuizResult } from "@/components/quiz/quiz-result";
import { prismAssessmentConfig } from "@/lib/quiz/variants/prism-assessment";

export function PrismAssessmentResultClient({
  quizId,
  report,
}: {
  quizId: string;
  report: string;
}) {
  return (
    <QuizResult
      result={{ id: quizId, report }}
      variant={prismAssessmentConfig}
    />
  );
}
