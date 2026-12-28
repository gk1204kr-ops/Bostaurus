import "server-only";
export function getLiveness() {
  return { status: "ok", service: "bostaurus-api" } as const;
}
