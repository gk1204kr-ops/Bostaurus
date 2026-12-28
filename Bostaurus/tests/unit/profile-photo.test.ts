import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { profilePhotoUrl, uploadProfilePhoto } from "@/server/modules/customer/profile-photo";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);
beforeEach(() => {
  vi.stubEnv("CLOUDINARY_CLOUD_NAME", "test-cloud");
  vi.stubEnv("CLOUDINARY_API_KEY", "test-key");
  vi.stubEnv("CLOUDINARY_API_SECRET", "test-secret");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("customer profile photos", () => {
  it("uses an opaque per-customer asset and cache-busting URL", () => {
    const url = profilePhotoUrl("customer-one", new Date(1000));
    expect(url).not.toContain("customer-one");
    expect(url).toContain("?v=1000");
    expect(url).not.toBe(profilePhotoUrl("customer-two", new Date(1000)));
  });
  it("rejects empty, oversized, disguised, and unsupported files before external calls", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    for (const file of [
      new File([], "x.png", { type: "image/png" }),
      new File([new Uint8Array(3 * 1024 * 1024 + 1)], "x.png", { type: "image/png" }),
      new File(["<svg></svg>"], "x.png", { type: "image/png" }),
      new File([png], "x.svg", { type: "image/svg+xml" }),
    ])
      await expect(uploadProfilePhoto("one", file)).rejects.toMatchObject({
        code: "VALIDATION_ERROR",
      });
    expect(fetch).not.toHaveBeenCalled();
  });
  it("signs a customer-owned replacement upload with server credentials", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url, init: RequestInit) => {
        const body = init.body as FormData;
        const id = `bostaurus/profiles/${createHash("sha256").update("one").digest("hex")}`;
        expect(body.get("public_id")).toBe(id);
        expect(body.get("overwrite")).toBe("true");
        const signed = `invalidate=true&overwrite=true&public_id=${id}&timestamp=${body.get("timestamp")}test-secret`;
        expect(body.get("signature")).toBe(createHash("sha1").update(signed).digest("hex"));
        return Response.json({
          public_id: id,
          secure_url: "https://res.cloudinary.com/test-cloud/image/upload/test.png",
        });
      }),
    );
    await expect(
      uploadProfilePhoto("one", new File([png], "photo.png", { type: "image/png" })),
    ).resolves.toBeUndefined();
  });
  it("returns a safe service error when credentials or the provider are unavailable", async () => {
    vi.stubEnv("CLOUDINARY_API_SECRET", "");
    await expect(
      uploadProfilePhoto("one", new File([png], "photo.png", { type: "image/png" })),
    ).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
    vi.stubEnv("CLOUDINARY_API_SECRET", "test-secret");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("provider detail")));
    await expect(
      uploadProfilePhoto("one", new File([png], "photo.png", { type: "image/png" })),
    ).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
  });
});
