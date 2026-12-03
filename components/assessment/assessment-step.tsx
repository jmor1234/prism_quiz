"use client";

import { chipClass, fieldClass, hintClass, questionClass } from "@/components/quiz/quiz-theme";
import { Textarea } from "@/components/ui/textarea";

export function AssessmentStep({
  question,
  hint,
  options,
  selectedOptions,
  freeText,
  freeTextPlaceholder,
  multiSelect = true,
  onToggleOption,
  onFreeTextChange,
}: {
  question: string;
  hint?: string;
  options: { value: string; label: string }[];
  selectedOptions: string[];
  freeText: string;
  freeTextPlaceholder: string;
  multiSelect?: boolean;
  onToggleOption: (value: string) => void;
  onFreeTextChange: (text: string) => void;
}) {

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h2 className={questionClass}>
          {question}
        </h2>
        {hint && <p className={hintClass}>{hint}</p>}
        {multiSelect && options.length > 0 && (
          <p className={hintClass}>Select all that apply</p>
        )}
      </div>

      {options.length > 0 && (
        <div className="flex flex-wrap justify-center gap-3">
          {options.map((option) => {
            const isSelected = selectedOptions.includes(option.value);
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onToggleOption(option.value)}
                className={chipClass(isSelected)}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      )}

      <Textarea
        value={freeText}
        onChange={(e) => onFreeTextChange(e.target.value)}
        placeholder={freeTextPlaceholder}
        rows={3}
        className={fieldClass}
        aria-label={question}
      />
    </div>
  );
}
