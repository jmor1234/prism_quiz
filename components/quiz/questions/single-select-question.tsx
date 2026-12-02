"use client";

import { useState, useRef, useEffect } from "react";
import { chipClass, fieldClass, questionClass, hintClass } from "../quiz-theme";
import type { SingleSelectQuestionConfig } from "@/lib/quiz/types";
import {
  isOtherValue,
  getOtherText,
  buildOtherValue,
  OTHER_VALUE,
} from "@/lib/quiz/otherOption";

export function SingleSelectQuestion({
  config,
  value,
  onChange,
}: {
  config: SingleSelectQuestionConfig;
  value: string | null;
  onChange: (value: string) => void;
}) {
  const otherActive = value !== null && isOtherValue(value);
  const [otherText, setOtherText] = useState(() =>
    otherActive ? getOtherText(value) : ""
  );
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus the input when "Other" is first selected
  useEffect(() => {
    if (otherActive && inputRef.current) {
      inputRef.current.focus();
    }
  }, [otherActive]);


  return (
    <div className="space-y-8">
      <h2 className={questionClass}>{config.question}</h2>
      {config.hint && <p className={hintClass}>{config.hint}</p>}
      <div className="flex flex-wrap justify-center gap-3">
        {config.options.map((option) => {
          const isSelected = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                setOtherText("");
                onChange(option.value);
              }}
              className={chipClass(isSelected)}
            >
              {option.label}
            </button>
          );
        })}
        {config.allowOther !== false && (
          <button
            type="button"
            onClick={() => {
              if (!otherActive) onChange(OTHER_VALUE);
            }}
            className={chipClass(otherActive)}
          >
            Other (specify)
          </button>
        )}
      </div>
      {config.allowOther !== false && otherActive && (
        <div className="animate-in fade-in slide-in-from-top-2 duration-200">
          <input
            ref={inputRef}
            type="text"
            value={otherText}
            onChange={(e) => {
              setOtherText(e.target.value);
              onChange(buildOtherValue(e.target.value));
            }}
            placeholder="Please specify…"
            maxLength={500}
            aria-label="Please specify"
            className={fieldClass}
          />
        </div>
      )}
    </div>
  );
}
