import { afterEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/v1/health/live/route";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
it("reports only liveness with no database configuration", async () => {
  vi.stubEnv("DATABASE_URL", "");
  vi.stubEnv("DIRECT_URL", "");
  vi.spyOn(console, "info").mockImplementation(() => {});
  const response = await GET(new Request("http://localhost/api/v1/health/live"));
  expect(response.status).toBe(200);
  expect(response.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/);
  expect(await response.json()).toEqual({
    success: true,
    data: { status: "ok", service: "bostaurus-api" },
  });
});
