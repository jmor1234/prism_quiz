"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { chipClass, questionClass, hintClass } from "../quiz-theme";
import type {
  YesNoQuestionConfig,
  YesNoWithFollowUp,
  YesNoAnswer,
  OptionConfig,
} from "@/lib/quiz/types";

// --- YesNoToggle (reusable sub-component) ---
//
// Renders Yes/No by default. When `allowUnsure` is true, an "Unsure" button
// appears between them. Selected state uses the same gold accent for all
// three — the label and position carry the meaning.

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

// --- OptionMultiSelect (for conditional follow-up) ---

function OptionMultiSelect({
  options,
  selected,
  onChange,
}: {
  options: OptionConfig[];
  selected: string[];
  onChange: (selected: string[]) => void;
}) {
  const toggle = (value: string) => {
    if (selected.includes(value)) {
      onChange(selected.filter((s) => s !== value));
    } else {
      onChange([...selected, value]);
    }
  };


  return (
    <div className="flex flex-wrap justify-center gap-3">
      {options.map((option) => {
        const isSelected = selected.includes(option.value);
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => toggle(option.value)}
            className={chipClass(isSelected)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

// --- Main YesNoQuestion component ---

export function YesNoQuestion({
  config,
  value,
  onChange,
}: {
  config: YesNoQuestionConfig;
  value: YesNoAnswer | YesNoWithFollowUp;
  onChange: (value: YesNoAnswer | YesNoWithFollowUp) => void;
}) {
  if (config.conditionalFollowUp) {
    const compound = value as YesNoWithFollowUp;
    const answer = compound?.answer ?? null;
    const followUp = compound?.followUp ?? [];

    return (
      <div className="space-y-8">
        <h2 className={questionClass}>{config.question}</h2>
        <YesNoToggle
          value={answer}
          allowUnsure={config.allowUnsure}
          onChange={(v) =>
            onChange({
              answer: v,
              // followUp options are only relevant on Yes; clear otherwise
              followUp: v === true ? followUp : [],
            })
          }
        />
        {answer === true && (
          <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
            <p className={hintClass}>{config.conditionalFollowUp.prompt}</p>
            <OptionMultiSelect
              options={config.conditionalFollowUp.options}
              selected={followUp}
              onChange={(newFollowUp) =>
                onChange({ answer: true, followUp: newFollowUp })
              }
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <h2 className={questionClass}>{config.question}</h2>
      <YesNoToggle
        value={value as YesNoAnswer}
        allowUnsure={config.allowUnsure}
        onChange={(v) => onChange(v)}
      />
    </div>
  );
}
