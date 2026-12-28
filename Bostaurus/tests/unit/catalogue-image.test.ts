import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { uploadTestImage } from "@/server/modules/catalogue/cloudinary";
import { catalogueImageMaxBytes } from "@/contracts/catalogue-image";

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

describe("catalogue image uploads", () => {
  it("rejects empty, oversized, unsupported and disguised files before contacting Cloudinary", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    for (const file of [
      new File([], "empty.png", { type: "image/png" }),
      new File([new Uint8Array(catalogueImageMaxBytes + 1)], "large.png", { type: "image/png" }),
      new File([png], "bad.svg", { type: "image/svg+xml" }),
      new File(["not an image"], "fake.png", { type: "image/png" }),
    ]) {
      await expect(uploadTestImage(file)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    }
    expect(fetch).not.toHaveBeenCalled();
  });
  it("signs a valid image upload without exposing the API secret", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url, init: RequestInit) => {
        const form = init.body as FormData;
        expect(form.get("signature")).toBe(
          createHash("sha1")
            .update(`folder=bostaurus/tests&timestamp=${form.get("timestamp")}test-secret`)
            .digest("hex"),
        );
        expect(form.get("file")).toBeInstanceOf(File);
        expect([...form.values()]).not.toContain("test-secret");
        return Response.json({
          secure_url: "https://res.cloudinary.com/test-cloud/image/upload/test.png",
          public_id: "bostaurus/tests/test",
        });
      }),
    );
    await expect(
      uploadTestImage(new File([png], "test.png", { type: "image/png" })),
    ).resolves.toMatchObject({ imagePublicId: "bostaurus/tests/test" });
  });
  it.each(["network", "html", "invalid", "rejected"])(
    "maps %s provider failures to a safe service error",
    async (kind) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => {
          if (kind === "network") throw new Error("sensitive provider detail");
          if (kind === "html") return new Response("<html>Error</html>");
          if (kind === "invalid") return Response.json({});
          return new Response("provider error", { status: 503 });
        }),
      );
      await expect(
        uploadTestImage(new File([png], "test.png", { type: "image/png" })),
      ).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
    },
  );
});
