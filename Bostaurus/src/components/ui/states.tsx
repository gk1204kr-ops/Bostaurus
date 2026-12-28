import type { ReactNode } from "react";
export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="empty-state">
      <span className="empty-symbol" aria-hidden="true">
        ⌑
      </span>
      <h2>{title}</h2>
      <p>{children}</p>
    </div>
  );
}
export function LoadingState() {
  return (
    <div className="state-card" role="status">
      <p>Loading workspace…</p>
      <div className="skeleton" aria-hidden="true" />
    </div>
  );
}
