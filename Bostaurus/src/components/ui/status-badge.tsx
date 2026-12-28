const tones: Record<string, string> = {
  PAID: "success",
  ACCEPTED: "success",
  COMPLETED: "success",
  PUBLISHED: "success",
  VERIFIED: "success",
  ACTIVE: "success",
  CONFIRMED: "success",
  AWAITING_PAYMENT: "warning",
  PENDING: "warning",
  EXPECTED: "warning",
  QUEUED: "warning",
  PICKUP_REQUESTED: "warning",
  MEDIUM: "warning",
  IN_PROGRESS: "info",
  IN_TRANSIT: "info",
  PICKED_UP: "info",
  PICKUP_SCHEDULED: "info",
  DELIVERED: "info",
  RECEIVED: "info",
  RESULTS_ENTERED: "review",
  SUBMITTED_FOR_REVIEW: "review",
  AWAITING_VERIFICATION: "review",
  FAILED: "danger",
  REJECTED: "danger",
  EXCEPTION: "danger",
  HIGH: "danger",
  LOW: "success",
  CANCELLED: "neutral",
  EXPIRED: "neutral",
  SUPERSEDED: "neutral",
  DRAFT: "neutral",
  CREATED: "neutral",
  INACTIVE: "neutral",
};

export function statusLabel(status: string) {
  return status
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\bawaiting\b/g, "pending")
    .replace(/^./, (value) => value.toUpperCase());
}

export function statusTone(status: string) {
  return tones[status.toUpperCase()] ?? "neutral";
}

export function StatusBadge({ status }: { status: string }) {
  return <span className={`status-pill status-${statusTone(status)}`}>{statusLabel(status)}</span>;
}
