"use client";

import { useEffect } from "react";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  primaryButtonClass,
  ghostButtonClass,
} from "@/components/quiz/quiz-theme";
import { WizardShell } from "@/components/wizard-shell";
import { captureUTMParams } from "@/lib/utmStorage";

import { useAssessmentWizard } from "./use-assessment-wizard";
import { StepTransition } from "./step-transition";
import { IntroScreen } from "./intro-screen";
import { AssessmentStep } from "./assessment-step";
import { AssessmentLoading } from "./assessment-loading";
import { AssessmentResult } from "./assessment-result";

export function AssessmentClient({ bookingUrl }: { bookingUrl: string }) {
  const wizard = useAssessmentWizard();

  useEffect(() => {
    captureUTMParams();
  }, []);

  // Hydration guard
  if (!wizard.isHydrated) {
    return <div className="min-h-dvh quiz-background" />;
  }

  // Full-screen states
  if (wizard.phase === "generating") {
    return <AssessmentLoading />;
  }

  if (wizard.phase === "result" && wizard.result) {
    return (
      <AssessmentResult
        report={wizard.result.report}
        resultId={wizard.result.id}
        bookingUrl={bookingUrl}
      />
    );
  }

  const answering = wizard.phase === "answering";

  // This flow serves paid-ad traffic with one next step, so the header does
  // not link out to the quiz list.
  return (
    <WizardShell
      homeHref={null}
      progress={answering ? wizard.progressEstimate : undefined}
      stepLabel={
        answering
          ? `${wizard.stepIndex + 1} of ${wizard.totalQuestions}`
          : undefined
      }
      footer={
        answering ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={wizard.back}
              className={ghostButtonClass}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </button>
            <button
              type="button"
              onClick={wizard.next}
              disabled={!wizard.isValid}
              className={cn(primaryButtonClass, "flex-1")}
            >
              {wizard.stepIndex + 1 === wizard.totalQuestions
                ? "Get Your Assessment"
                : "Next"}
            </button>
          </div>
        ) : undefined
      }
    >
      <StepTransition
        stepKey={wizard.phase === "intro" ? "intro" : wizard.stepIndex}
        direction={wizard.direction}
      >
        {wizard.phase === "intro" && <IntroScreen onStart={wizard.start} />}

        {answering && (
          <AssessmentStep
            question={wizard.currentQuestion}
            options={wizard.currentOptions}
            selectedOptions={wizard.selectedOptions}
            freeText={wizard.freeText}
            freeTextPlaceholder={wizard.currentPlaceholder}
            multiSelect={wizard.currentMultiSelect}
            onToggleOption={wizard.toggleOption}
            onFreeTextChange={wizard.setFreeText}
          />
        )}

        {wizard.phase === "error" && (
          <div className="space-y-5 text-center" role="alert">
            <p className="font-[family-name:var(--font-display)] text-xl font-bold">
              Something went wrong
            </p>
            <p className="text-sm text-muted-foreground">{wizard.error}</p>
            <button
              type="button"
              onClick={wizard.retry}
              className={cn(primaryButtonClass, "px-8")}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Try Again
            </button>
          </div>
        )}
      </StepTransition>
    </WizardShell>
  );
}
