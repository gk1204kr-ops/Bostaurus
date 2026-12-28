import { describe, expect, it } from "vitest";
import { getAppEnvironment, requireDatabaseUrl } from "@/server/env";

describe("lazy server environment", () => {
  it("supports a credential-free foundation", () => {
    expect(getAppEnvironment({})).toBe("development");
    expect(getAppEnvironment({ APP_ENV: "test" })).toBe("test");
    expect(getAppEnvironment({ NODE_ENV: "production" })).toBe("production");
    expect(() => getAppEnvironment({ APP_ENV: "invalid-secret" })).toThrow(
      "APP_ENV must be development, test, or production",
    );
  });
  it.each(["MONGODB_URI", "DATABASE_URL", "TEST_DATABASE_URL"] as const)(
    "requires %s only on explicit access",
    (name) => {
      expect(() => requireDatabaseUrl(name, {})).toThrow(
        "MONGODB_URI (or DATABASE_URL) must be configured with a valid MongoDB URL",
      );
      expect(() =>
        requireDatabaseUrl(name, { [name]: "https://secret.invalid/private" }),
      ).toThrow("MONGODB_URI (or DATABASE_URL) must be configured with a valid MongoDB URL");
      expect(
        requireDatabaseUrl(name, { [name]: "mongodb+srv://user:pass@cluster.example.net/bostaurus" }),
      ).toBe("mongodb+srv://user:pass@cluster.example.net/bostaurus");
    },
  );
});
