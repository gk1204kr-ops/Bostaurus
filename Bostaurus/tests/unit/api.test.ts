import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { apiSuccess, apiFailure } from "@/server/api/response";
import { AppError, errorDefinitions } from "@/server/api/errors";
import { withApiHandler } from "@/server/api/handler";
import { parseInput } from "@/server/api/validation";

afterEach(() => vi.restoreAllMocks());
describe("API contract", () => {
  it("returns data and optional metadata with the supplied status", async () => {
    const response = apiSuccess({ id: "record" }, { status: 201, meta: { page: 1 } });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      success: true,
      data: { id: "record" },
      meta: { page: 1 },
    });
    expect(await apiSuccess(null).json()).toEqual({ success: true, data: null });
  });
  it.each(Object.entries(errorDefinitions))(
    "maps %s to its fixed public contract",
    async (code, definition) => {
      const response = apiFailure(new AppError(code as keyof typeof errorDefinitions), "request-1");
      expect(response.status).toBe(definition.status);
      expect(await response.json()).toEqual({
        success: false,
        error: { code, message: definition.message, requestId: "request-1" },
      });
    },
  );
  it("sanitizes unexpected errors", async () => {
    const response = apiFailure(new Error("SQL password=secret /private/file"), "request-2");
    expect(response.status).toBe(500);
    expect(await response.text()).not.toMatch(/SQL|secret|private|stack/);
  });
  it("preserves field structure without leaking supplied values or custom messages", async () => {
    const schema = z.object({ name: z.string().min(3, "secret-input") });
    expect(parseInput(schema, { name: "valid" })).toEqual({ name: "valid" });
    let failure: unknown;
    try {
      parseInput(schema, { name: "x" });
    } catch (error) {
      failure = error;
    }
    const response = apiFailure(failure, "validation-id");
    expect(response.status).toBe(422);
    expect((await response.json()).error.fields).toEqual({ name: ["Invalid value"] });
  });
  it("generates independent IDs and logs only trusted metadata on failure", async () => {
    const logs = vi.spyOn(console, "info").mockImplementation(() => {});
    const handler = withApiHandler("/api/v1/example/[id]", async () => {
      throw new Error("private-database-secret");
    });
    const request = new Request(
      "https://example.invalid/api/v1/example/sensitive-id?token=secret",
      {
        headers: {
          "x-request-id": "attacker".repeat(100),
          Authorization: "Bearer private-token",
          Cookie: "session=private-cookie",
        },
      },
    );
    const first = await handler(request);
    const second = await handler(request);
    const firstId = first.headers.get("x-request-id");
    expect(firstId).toMatch(/^[0-9a-f-]{36}$/);
    expect(second.headers.get("x-request-id")).not.toBe(firstId);
    expect((await first.json()).error.requestId).toBe(firstId);
    expect(first.headers.get("cache-control")).toBe("no-store");
    const log = JSON.parse(logs.mock.calls[0][0] as string);
    expect(log).toMatchObject({
      requestId: firstId,
      route: "/api/v1/example/[id]",
      method: "GET",
      status: 500,
    });
    expect(JSON.stringify(logs.mock.calls)).not.toMatch(
      /attacker|private|sensitive-id|token=|Cookie|Authorization/,
    );
  });
});
