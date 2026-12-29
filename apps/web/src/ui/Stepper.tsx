"use client";

import { Icon } from "./icons";

export function Stepper({
  steps,
  step,
  doneAll,
}: {
  steps: string[];
  step: number;
  doneAll?: boolean;
}) {
  const current = steps[Math.max(0, Math.min(steps.length, step) - 1)] ?? "";
  return (
    <div className={`stepper ${doneAll ? "green" : ""}`}>
      <p className="sr-only" aria-live="polite">
        {doneAll ? "All steps complete" : `Step ${step} of ${steps.length}: ${current}`}
      </p>
      <ol className="steps5">
        {steps.map((label, index) => {
          const n = index + 1;
          const done = Boolean(doneAll) || step > n;
          const cur = !doneAll && step === n;
          return (
            <li key={label} className={`st ${done ? "done" : ""} ${cur ? "cur" : ""}`}>
              <div className="c">{done ? <Icon name="check" size={15} /> : n}</div>
              <div className="l">
                {n}. {label}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function WizardActions({
  back,
  next,
  onBack,
  onNext,
}: {
  back?: string;
  next: string;
  onBack?: () => void;
  onNext?: () => void;
}) {
  return (
    <div className="actions">
      {back ? (
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          {back}
        </button>
      ) : (
        <span />
      )}
      {next ? (
        <button type="button" className="btn btn-blue" onClick={onNext}>
          {next}
        </button>
      ) : (
        <span />
      )}
    </div>
  );
}
