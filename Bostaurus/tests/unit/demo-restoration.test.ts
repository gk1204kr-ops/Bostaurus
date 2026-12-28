import { expect, it } from "vitest";
import { isAdminDemoLinkVisible } from "@/config/demo-scope";
it("restores every existing navigation target when the demo is disabled", () => {
  for (const path of [
    "payments",
    "reports",
    "laboratory",
    "samples",
    "shipments",
    "pickup-requests",
    "analytics",
    "audit",
    "bookings",
  ]) {
    expect(isAdminDemoLinkVisible(`/admin/${path}`, true)).toBe(false);
    expect(isAdminDemoLinkVisible(`/admin/${path}`, false)).toBe(true);
  }
});
