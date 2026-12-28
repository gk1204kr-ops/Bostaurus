import { describe, expect, it } from "vitest";
import {
  customerRegistrationSchema,
  mobileCredentialLoginSchema,
} from "@/server/modules/customer/schemas";

describe("unified mobile credential schemas", () => {
  it("accepts only the two explicit account portals while keeping old clients compatible", () => {
    for (const accountType of ["CUSTOMER", "STAFF"]) {
      expect(
        mobileCredentialLoginSchema.parse({
          identifier: "user@example.test",
          password: "secret",
          accountType,
        }).accountType,
      ).toBe(accountType);
    }
    expect(
      mobileCredentialLoginSchema.safeParse({
        identifier: "user@example.test",
        password: "secret",
        accountType: "SUPER_ADMIN",
      }).success,
    ).toBe(false);
  });
  it("requires and normalizes a customer email", () => {
    const value = customerRegistrationSchema.parse({
      email: " Farm.Owner@Example.COM ",
      password: "StrongPassphrase-2026",
      fullName: "Farm Owner",
    });
    expect(value.email).toBe("farm.owner@example.com");
  });

  it("rejects weak passwords and missing email", () => {
    expect(() =>
      customerRegistrationSchema.parse({
        email: "customer@example.com",
        password: "password1234",
        fullName: "Customer",
      }),
    ).toThrow();
    expect(() =>
      customerRegistrationSchema.parse({
        password: "StrongPassphrase-2026",
        fullName: "Customer",
      }),
    ).toThrow();
  });

  it("accepts staff email, customer ID, email, or phone identifiers", () => {
    for (const identifier of ["staff@bostaurus.local", "farm.owner", "+919876543210"]) {
      expect(mobileCredentialLoginSchema.parse({ identifier, password: "secret" }).identifier).toBe(
        identifier,
      );
    }
  });
});
