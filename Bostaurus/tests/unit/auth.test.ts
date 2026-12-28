import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword, validPassword } from "@/server/auth/password";
import { authorize, hasZoneAccess, getAccessibleZoneIds } from "@/server/authorization/policy";
import { assertSameOrigin } from "@/server/auth/http";
import { permissions, type AccessDto } from "@/contracts/access";
import { profileSchema } from "@/server/modules/access/schemas";
const actor: AccessDto = {
  id: "actor",
  name: "Staff",
  email: "staff@example.test",
  isActive: true,
  roles: ["ADMIN"],
  zones: [
    { id: "z", code: "Z1", name: "Zone", isActive: true },
    { id: "inactive", code: "Z2", name: "Inactive", isActive: false },
  ],
  permissions: ["DASHBOARD:VIEW"],
  globalZoneAccess: false,
};
describe("password security", () => {
  it("hashes at cost 12 and rejects wrong passwords", async () => {
    const hash = await hashPassword("Tidal!Forest92Cloud");
    expect(hash).toMatch(/^\$2[aby]\$12\$/);
    expect(await verifyPassword("Tidal!Forest92Cloud", hash)).toBe(true);
    expect(await verifyPassword("different", hash)).toBe(false);
  });
  it("enforces bytes and rejects common defaults", () => {
    expect(validPassword("password12345678")).toBe(false);
    expect(validPassword("Short!2")).toBe(false);
    expect(validPassword("é".repeat(36) + "A1!bc")).toBe(false);
    expect(validPassword("Ab9!cd" + "x".repeat(66))).toBe(true);
  });
  it("does not accept bcrypt truncated input", async () => {
    const value = "Ab9!cd" + "x".repeat(66);
    const hash = await hashPassword(value);
    expect(await verifyPassword(value + "x", hash)).toBe(false);
  });
});
describe("explicit policies", () => {
  it("denies anonymous, inactive and unknown actions", () => {
    expect(() => authorize(null, "DASHBOARD:VIEW")).toThrow();
    expect(() => authorize({ ...actor, isActive: false }, "DASHBOARD:VIEW")).toThrow();
    expect(() => authorize(actor, "UNKNOWN")).toThrow();
  });
  it.each(["ADMIN", "LAB_ASSISTANT"])(
    "blocks %s privilege operations even with accidental mappings",
    (role) => {
      const user = { ...actor, roles: [role], permissions: [...permissions] };
      for (const permission of permissions.filter(
        (p) =>
          ![
            "DASHBOARD:VIEW",
            "CATALOGUE:VIEW",
            "PRICING:VIEW",
            "PACKAGE:VIEW",
            "SERVICEABILITY:VIEW",
            "ANALYTICS:VIEW",
            ...(role === "ADMIN"
              ? [
                  "BOOKING:VIEW",
                  "PAYMENT:VIEW",
                  "LOGISTICS:VIEW",
                  "LOGISTICS:MANAGE",
                  "SAMPLE:INTAKE",
                  "LAB_TEST:VIEW",
                  "REPORT:VIEW",
                ]
              : [
                  "SAMPLE:INTAKE",
                  "LAB_TEST:VIEW",
                  "LAB_TEST:START",
                  "LAB_RESULT:EDIT",
                  "LAB_RESULT:SUBMIT",
                  "REPORT:VIEW",
                  "REPORT:GENERATE",
                ]),
          ].includes(p),
      ))
        expect(() => authorize(user, permission)).toThrow();
      for (const permission of [
        "CATALOGUE:VIEW",
        "PRICING:VIEW",
        "PACKAGE:VIEW",
        "SERVICEABILITY:VIEW",
        "ANALYTICS:VIEW",
        ...(role === "ADMIN"
          ? [
              "BOOKING:VIEW",
              "PAYMENT:VIEW",
              "LOGISTICS:VIEW",
              "LOGISTICS:MANAGE",
              "SAMPLE:INTAKE",
              "LAB_TEST:VIEW",
              "REPORT:VIEW",
            ]
          : [
              "SAMPLE:INTAKE",
              "LAB_TEST:VIEW",
              "LAB_TEST:START",
              "LAB_RESULT:EDIT",
              "LAB_RESULT:SUBMIT",
              "REPORT:VIEW",
              "REPORT:GENERATE",
            ]),
      ])
        expect(() => authorize(user, permission)).not.toThrow();
    },
  );
  it("requires the relevant permission for Super Admin", () => {
    expect(() => authorize({ ...actor, roles: ["SUPER_ADMIN"] }, "ZONE:CREATE")).toThrow();
    expect(() =>
      authorize({ ...actor, roles: ["SUPER_ADMIN"], permissions: [...permissions] }, "ZONE:CREATE"),
    ).not.toThrow();
  });
  it("checks assigned active zones", () => {
    expect(hasZoneAccess(actor, "z")).toBe(true);
    expect(hasZoneAccess(actor, "inactive")).toBe(false);
    expect(hasZoneAccess(actor, "other")).toBe(false);
    expect(getAccessibleZoneIds(actor)).toEqual(["z"]);
    expect(() => authorize(actor, "DASHBOARD:VIEW", "other")).toThrow();
  });
  it("profile input cannot grant roles or spoof actor", () => {
    expect(
      profileSchema.safeParse({ name: "Name", email: "a@example.test", roles: ["SUPER_ADMIN"] })
        .success,
    ).toBe(false);
    expect(
      profileSchema.safeParse({ name: "Name", email: "a@example.test", userId: "another" }).success,
    ).toBe(false);
  });
});
describe("central CSRF", () => {
  it("allows exact same origin", () => {
    expect(() =>
      assertSameOrigin(
        new Request("https://lab.test/api", { headers: { origin: "https://lab.test" } }),
      ),
    ).not.toThrow();
  });
  it.each([
    {},
    { origin: "https://evil.test" },
    { origin: "https://lab.test", "sec-fetch-site": "cross-site" },
  ])("rejects missing or cross origin %j", (headers) => {
    expect(() =>
      assertSameOrigin(new Request("https://lab.test/api", { headers: headers as HeadersInit })),
    ).toThrow();
  });
});
