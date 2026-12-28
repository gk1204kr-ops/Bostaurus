import { it, expect, vi } from "vitest";
const state = vi.hoisted(() => ({ ping: vi.fn() }));
vi.mock("@/server/db/prisma", () => ({ getPrisma: () => ({ $ping: state.ping }) }));
import { GET } from "@/app/api/v1/health/ready/route";
it("readiness requires a successful database query", async () => {
  state.ping.mockResolvedValueOnce(undefined);
  const response = await GET(new Request("https://lab.test/api/v1/health/ready"));
  expect(response.status).toBe(200);
  expect((await response.json()).data.status).toBe("ready");
  expect(state.ping).toHaveBeenCalled();
});
it("readiness returns safe 503 without database details", async () => {
  state.ping.mockRejectedValueOnce(new Error("private driver details"));
  const response = await GET(new Request("https://lab.test/api/v1/health/ready"));
  expect(response.status).toBe(503);
  expect(JSON.stringify(await response.json())).not.toContain("private");
});
