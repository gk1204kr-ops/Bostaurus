import { describe, expect, it } from "vitest";
import { shipmentQueueFilter } from "@/server/modules/logistics/service";
import { shipmentOperationsQuerySchema } from "@/server/modules/operations/schemas";

describe("operational queue filters", () => {
  it("builds a bounded overdue-pickup database predicate", () => {
    const now = new Date("2026-09-27T08:00:00.000Z");
    const query = shipmentOperationsQuerySchema.parse({ queue: "PICKUP_OVERDUE" });
    expect(shipmentQueueFilter(query.queue, now)).toEqual({
      status: "PICKUP_SCHEDULED",
      scheduledPickupAt: { lt: now },
    });
  });
});
