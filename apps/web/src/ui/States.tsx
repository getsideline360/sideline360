import type { ReactNode } from "react";

export function LoadingState({ label = "Loading" }: { label?: string }) {
  return (
    <div className="state" role="status" aria-live="polite">
      <p>{label}</p>
    </div>
  );
}

export function EmptyState({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="state">
      <h2 className="section-title">{title}</h2>
      {detail ? <p>{detail}</p> : null}
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  detail,
  onRetry,
}: {
  title?: string;
  detail?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="state" role="alert">
      <h2 className="section-title">{title}</h2>
      {detail ? <p>{detail}</p> : null}
      {onRetry ? (
        <button type="button" className="btn btn-blue" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  );
}

export function StateFrame({ children }: { children: ReactNode }) {
  return <div className="card state-frame">{children}</div>;
}
