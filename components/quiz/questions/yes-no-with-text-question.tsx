"use client";

import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { chipClass, fieldClass, questionClass, hintClass } from "../quiz-theme";
import type {
  YesNoWithTextQuestionConfig,
  YesNoWithText,
  YesNoAnswer,
} from "@/lib/quiz/types";

function answerToToggleValue(value: YesNoAnswer): string {
  if (value === null) return "";
  if (value === "unsure") return "unsure";
  return value ? "yes" : "no";
}

function toggleValueToAnswer(v: string): YesNoAnswer {
  if (v === "yes") return true;
  if (v === "no") return false;
  if (v === "unsure") return "unsure";
  return null;
}

function YesNoToggle({
  value,
  onChange,
  allowUnsure,
}: {
  value: YesNoAnswer;
  onChange: (v: YesNoAnswer) => void;
  allowUnsure?: boolean;
}) {

  return (
    <div className="flex justify-center">
      <ToggleGroup
        type="single"
        value={answerToToggleValue(value)}
        onValueChange={(v) => {
          if (!v) return;
          onChange(toggleValueToAnswer(v));
        }}
        className="gap-3 sm:gap-4 flex-wrap justify-center"
      >
        <ToggleGroupItem
          value="yes"
          className={chipClass(value === true, "lg")}
        >
          Yes
        </ToggleGroupItem>
        {allowUnsure && (
          <ToggleGroupItem
            value="unsure"
            className={chipClass(value === "unsure", "lg")}
          >
            Unsure
          </ToggleGroupItem>
        )}
        <ToggleGroupItem
          value="no"
          className={chipClass(value === false, "lg")}
        >
          No
        </ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
}

export function YesNoWithTextQuestion({
  config,
  value,
  onChange,
}: {
  config: YesNoWithTextQuestionConfig;
  value: YesNoWithText;
  onChange: (value: YesNoWithText) => void;
}) {
  const answer = value?.answer ?? null;
  const text = value?.text ?? "";
  // Textarea is useful when the user picks Yes OR Unsure ("I think dairy
  // but I'm not sure"). Hidden only on No.
  const showTextarea = answer === true || answer === "unsure";

  return (
    <div className="space-y-8">
      <h2 className={questionClass}>{config.question}</h2>
      {config.hint && <p className={hintClass}>{config.hint}</p>}
      <YesNoToggle
        value={answer}
        allowUnsure={config.allowUnsure}
        onChange={(v) => onChange({ answer: v, text })}
      />
      {showTextarea && (
        <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
          {config.textPrompt && <p className={hintClass}>{config.textPrompt}</p>}
          <Textarea
            value={text}
            onChange={(e) => onChange({ answer, text: e.target.value })}
            placeholder={config.placeholder ?? "Optional: add details if you'd like…"}
            rows={config.rows ?? 3}
            className={fieldClass}
            aria-label={config.textPrompt ?? "Additional details"}
          />
        </div>
      )}
    </div>
  );
}
