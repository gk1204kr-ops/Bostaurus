import { describe, expect, it, vi } from "vitest";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AdminShell } from "@/components/layout/admin-shell";
import { permissions, type AccessDto } from "@/contracts/access";
vi.mock("next/navigation", () => ({ usePathname: () => "/admin", useRouter: () => ({}) }));
const actor = {
  id: "demo-test",
  name: "Admin",
  email: "admin@example.test",
  isActive: true,
  roles: ["SUPER_ADMIN"],
  permissions: [...permissions],
  zones: [],
  globalZoneAccess: true,
} as AccessDto;
describe("Admin navigation", () => {
  it("renders the complete permitted workspace and global search", () => {
    const html = renderToStaticMarkup(
      createElement(AdminShell, { actor } as ComponentProps<typeof AdminShell>, "content"),
    );
    for (const path of ["customers", "staff", "zones", "service-areas", "catalogue/tests"])
      expect(html).toContain(`/admin/${path}`);
    for (const path of [
      "payments",
      "reports",
      "bookings",
      "laboratory",
      "samples",
      "shipments",
      "pickup-requests",
      "analytics",
      "audit",
    ])
      expect(html).toContain(`href="/admin/${path}`);
    expect(html).toContain('role="search"');
  });
  it("does not expose staff navigation to an unprivileged actor", () => {
    const html = renderToStaticMarkup(
      createElement(
        AdminShell,
        {
          actor: { ...actor, roles: ["LAB_ASSISTANT"], permissions: ["DASHBOARD:VIEW"] },
        } as ComponentProps<typeof AdminShell>,
        "content",
      ),
    );
    expect(html).not.toContain('href="/admin/staff"');
    expect(html).not.toContain('href="/admin/reports"');
  });
});
