"use client";

import { type ClipboardEvent, type KeyboardEvent, useEffect, useRef } from "react";
import { digitsOnly } from "@/lib/sign-in";

export function CodeDigits({
  value,
  disabled,
  readOnly = false,
  invalid,
  autoFocus,
  autoFocusIndex = 0,
  onChange,
}: {
  value: string;
  disabled: boolean;
  readOnly?: boolean;
  invalid: boolean;
  autoFocus: boolean;
  autoFocusIndex?: number;
  onChange: (value: string) => void;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, index) => value[index] ?? "");
  const slots = [1, 2, 3, 4, 5, 6] as const;

  useEffect(() => {
    if (autoFocus) refs.current[autoFocusIndex]?.focus();
  }, [autoFocus, autoFocusIndex]);

  function setDigit(index: number, next: string) {
    if (readOnly || disabled) return;
    const cleaned = digitsOnly(next);
    if (cleaned.length > 1) {
      onChange(cleaned);
      refs.current[Math.min(cleaned.length, 5)]?.focus();
      return;
    }
    const chars = digits.slice();
    chars[index] = cleaned;
    const joined = chars.join("").slice(0, 6);
    onChange(joined);
    if (cleaned && index < 5) refs.current[index + 1]?.focus();
  }

  function onPaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    if (readOnly || disabled) return;
    const pasted = digitsOnly(event.clipboardData.getData("text"));
    if (!pasted) return;
    onChange(pasted);
    refs.current[Math.min(pasted.length, 5)]?.focus();
  }

  function onKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (readOnly || disabled) return;
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      event.preventDefault();
      const chars = digits.slice();
      chars[index - 1] = "";
      onChange(chars.join(""));
      refs.current[index - 1]?.focus();
    }
    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      refs.current[index - 1]?.focus();
    }
    if (event.key === "ArrowRight" && index < 5) {
      event.preventDefault();
      refs.current[index + 1]?.focus();
    }
  }

  return (
    <fieldset className={`codedigits${invalid ? " invalid" : ""}`} disabled={disabled}>
      <legend>6-digit code</legend>
      <div className="codedigitrow">
        {slots.map((slot) => {
          const index = slot - 1;
          return (
            <input
              key={`digit-${slot}`}
              ref={(node) => {
                refs.current[index] = node;
              }}
              className="codedigit"
              inputMode="numeric"
              autoComplete={slot === 1 ? "one-time-code" : "off"}
              aria-label={`Digit ${slot} of 6`}
              aria-invalid={invalid || undefined}
              maxLength={slot === 1 ? 6 : 1}
              value={digits[index] ?? ""}
              disabled={disabled}
              readOnly={readOnly}
              onChange={(event) => setDigit(index, event.target.value)}
              onPaste={onPaste}
              onKeyDown={(event) => onKeyDown(index, event)}
            />
          );
        })}
      </div>
    </fieldset>
  );
}
