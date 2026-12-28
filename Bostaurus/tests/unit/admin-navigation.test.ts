import { describe, expect, it } from "vitest";
import type { AccessDto } from "@/contracts/access";
import { canSeeAdminPage } from "@/contracts/admin-navigation";
import { statusLabel } from "@/components/ui/status-badge";

describe("admin presentation", () => {
  const actor = (roles: string[]) => ({ roles }) as AccessDto;
  it("restricts lab assistant menus to laboratory work even with catalogue read permissions", () => {
    for (const path of [
      "/admin",
      "/admin/samples",
      "/admin/lab-intake",
      "/admin/laboratory",
      "/admin/reports",
    ])
      expect(canSeeAdminPage(actor(["LAB_ASSISTANT"]), path)).toBe(true);
    for (const path of [
      "/admin/catalogue/tests",
      "/admin/catalogue/categories",
      "/admin/catalogue/pricing",
      "/admin/staff",
      "/admin/payments",
      "/admin/service-areas",
    ])
      expect(canSeeAdminPage(actor(["LAB_ASSISTANT"]), path)).toBe(false);
  });
  it("honors administrative roles, including multi-role staff", () => {
    for (const roles of [["ADMIN"], ["SUPER_ADMIN"], ["ADMIN", "LAB_ASSISTANT"]])
      expect(canSeeAdminPage(actor(roles), "/admin/catalogue/tests")).toBe(true);
    expect(canSeeAdminPage(actor([]), "/admin")).toBe(false);
  });
  it("shows pending without renaming persisted status codes", () => {
    expect(statusLabel("AWAITING_PAYMENT")).toBe("Pending payment");
    expect(statusLabel("AWAITING_VERIFICATION")).toBe("Pending verification");
  });
});
