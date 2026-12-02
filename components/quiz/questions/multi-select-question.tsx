"use client";

import { useState, useRef, useEffect } from "react";
import { chipClass, fieldClass, questionClass, hintClass } from "../quiz-theme";
import type { MultiSelectQuestionConfig, OptionConfig } from "@/lib/quiz/types";
import {
  isOtherValue,
  getOtherText,
  buildOtherValue,
  OTHER_VALUE,
} from "@/lib/quiz/otherOption";

export function MultiSelectQuestion({
  config,
  value,
  onChange,
}: {
  config: MultiSelectQuestionConfig;
  value: string[];
  onChange: (value: string[]) => void;
}) {
  const otherEntry = value.find(isOtherValue);
  const otherActive = otherEntry !== undefined;
  const [otherText, setOtherText] = useState(() =>
    otherEntry ? getOtherText(otherEntry) : ""
  );
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (otherActive && inputRef.current) {
      inputRef.current.focus();
    }
  }, [otherActive]);

  const toggle = (optionValue: string) => {
    if (value.includes(optionValue)) {
      onChange(value.filter((s) => s !== optionValue));
    } else {
      onChange([...value, optionValue]);
    }
  };

  const toggleOther = () => {
    if (otherActive) {
      onChange(value.filter((v) => !isOtherValue(v)));
      setOtherText("");
    } else {
      onChange([...value, OTHER_VALUE]);
    }
  };

  const handleOtherTextChange = (text: string) => {
    setOtherText(text);
    const newValue = buildOtherValue(text);
    onChange(value.map((v) => (isOtherValue(v) ? newValue : v)));
  };

  return (
    <div className="space-y-8">
      <h2 className={questionClass}>{config.question}</h2>
      {config.hint && <p className={hintClass}>{config.hint}</p>}
      <OptionButtons
        options={config.options}
        selected={value}
        onToggle={toggle}
        allowOther={config.allowOther !== false}
        otherActive={otherActive}
        onToggleOther={toggleOther}
      />
      {config.allowOther !== false && otherActive && (
        <div className="animate-in fade-in slide-in-from-top-2 duration-200">
          <input
            ref={inputRef}
            type="text"
            value={otherText}
            onChange={(e) => handleOtherTextChange(e.target.value)}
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

function OptionButtons({
  options,
  selected,
  onToggle,
  allowOther,
  otherActive,
  onToggleOther,
}: {
  options: OptionConfig[];
  selected: string[];
  onToggle: (value: string) => void;
  allowOther?: boolean;
  otherActive?: boolean;
  onToggleOther?: () => void;
}) {

  return (
    <div className="flex flex-wrap justify-center gap-3">
      {options.map((option) => {
        const isSelected = selected.includes(option.value);
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onToggle(option.value)}
            className={chipClass(isSelected)}
          >
            {option.label}
          </button>
        );
      })}
      {allowOther && onToggleOther && (
        <button
          type="button"
          onClick={onToggleOther}
          className={chipClass(!!otherActive)}
        >
          Other (specify)
        </button>
      )}
    </div>
  );
}
