import { afterEach, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/server/db/types";
import { listTests, listPackages } from "@/server/modules/catalogue/service";

afterEach(() => vi.useRealTimers());

it("uses request time for effective prices after a warm server crosses a price boundary", async () => {
  vi.useFakeTimers();
  const findMany = vi.fn().mockResolvedValue([]);
  const db = { test: { findMany }, testPackage: { findMany } } as unknown as PrismaClient;
  vi.setSystemTime(new Date("2026-11-14T01:00:00Z"));
  await listTests(db, null, {}, true);
  const firstDate = findMany.mock.calls[0][0].include.prices.where.effectiveFrom.lte;
  vi.setSystemTime(new Date("2026-11-15T01:00:00Z"));
  await listTests(db, null, {}, true);
  await listPackages(db, null, {}, true);
  expect(firstDate.toISOString()).toBe("2026-11-14T01:00:00.000Z");
  for (const call of findMany.mock.calls.slice(1)) {
    expect(call[0].include.prices.where.effectiveFrom.lte.toISOString()).toBe(
      "2026-11-15T01:00:00.000Z",
    );
  }
});
