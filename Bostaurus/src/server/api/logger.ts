import "server-only";

type RequestLog = {
  requestId: string;
  method: string;
  route: string;
  status: number;
  durationMs: number;
};
export function logRequest(entry: RequestLog) {
  // Explicit allowlist. Never spread arbitrary metadata or serialize requests/errors.
  const record = {
    event: "api.request.completed",
    timestamp: new Date().toISOString(),
    requestId: entry.requestId,
    method: entry.method,
    route: entry.route,
    status: entry.status,
    durationMs: entry.durationMs,
  };
  console.info(JSON.stringify(record));
}
