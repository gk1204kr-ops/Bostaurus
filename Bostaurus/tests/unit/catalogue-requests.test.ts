import { afterEach, describe, expect, it, vi } from "vitest";
import {
  readCatalogueResponse,
  uploadTestImage,
  validateCatalogueInput,
  writeCatalogue,
} from "@/components/catalogue/requests";
import { catalogueImageMaxBytes } from "@/contracts/catalogue-image";
import { catalogueTestSchema, testVersionSchema } from "@/server/modules/catalogue/schemas";

afterEach(() => vi.unstubAllGlobals());

describe("catalogue form validation and transport", () => {
  it("requires a valid code, nonblank name and selected category before making requests", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    for (const body of [
      { code: "x", name: "Test", categoryId: "cat" },
      { code: "OK", name: "   ", categoryId: "cat" },
      { code: "OK", name: "Test", categoryId: "   " },
      { code: "bad code", name: "Test", categoryId: "cat" },
    ]) {
      expect(catalogueTestSchema.safeParse(body).success).toBe(false);
      await expect(writeCatalogue("tests", "POST", body)).rejects.toThrow();
    }
    expect(fetch).not.toHaveBeenCalled();
    expect(
      validateCatalogueInput("tests", {
        code: " seed-01 ",
        name: " Seed test ",
        categoryId: " cat ",
      }),
    ).toEqual({ code: "SEED-01", name: "Seed test", categoryId: "cat" });
  });
  it("validates related sample requirements, parameters and effective prices", () => {
    for (const body of [
      { sampleTypeId: " " },
      { sampleTypeId: "sample", turnaroundHours: 0 },
      { sampleTypeId: "sample", sampleQuantity: "9999999999" },
      { sampleTypeId: "sample", sampleQuantity: "1.1234" },
      { sampleTypeId: "sample", sampleQuantity: "0" },
      { sampleTypeId: "sample", sampleQuantity: "5", sampleQuantityUnit: " " },
    ])
      expect(testVersionSchema.safeParse(body).success).toBe(false);
    expect(() =>
      validateCatalogueInput("test-versions/v/parameters", {
        parameterDefinitionId: "p",
        referenceMin: "8",
        referenceMax: "7",
      }),
    ).toThrow(/Reference minimum/);
    expect(() =>
      validateCatalogueInput("tests/t/prices", { amount: "1e3", effectiveFrom: "2026-01-01" }),
    ).toThrow(/Amount/);
    expect(() =>
      validateCatalogueInput("test-prices/p", {
        amount: "100",
        currency: "INR",
        effectiveFrom: "2026-01-02",
        effectiveTo: "2026-01-01",
        isActive: true,
      }),
    ).toThrow(/Effective end/);
    expect(() =>
      validateCatalogueInput("categories", { code: "CAT", name: " ", displayOrder: 0 }),
    ).toThrow(/Name/);
    expect(() => validateCatalogueInput("packages/p/items", { testId: " " })).toThrow(/Test/);
  });
  it("rejects large and unsupported images before uploading", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    await expect(
      uploadTestImage(
        new File([new Uint8Array(catalogueImageMaxBytes + 1)], "big.png", { type: "image/png" }),
      ),
    ).rejects.toThrow(/3 MB/);
    await expect(
      uploadTestImage(new File(["svg"], "bad.svg", { type: "image/svg+xml" })),
    ).rejects.toThrow(/valid JPG/);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("converts plain-text 413 and HTML errors into readable messages", async () => {
    await expect(
      readCatalogueResponse(new Response("Request Entity Too Large", { status: 413 })),
    ).rejects.toThrow(/3 MB/);
    await expect(
      readCatalogueResponse(new Response("<html>Gateway failure</html>", { status: 502 })),
    ).rejects.toThrow(/HTTP 502/);
    await expect(readCatalogueResponse(new Response("Login", { status: 401 }))).rejects.toThrow(
      /Sign in again/,
    );
    await expect(
      readCatalogueResponse(
        Response.json(
          { error: { message: "Invalid", fields: { categoryId: ["Select an active category."] } } },
          { status: 422 },
        ),
      ),
    ).rejects.toThrow(/Category: Select an active category/);
    await expect(
      readCatalogueResponse(Response.json({ error: { message: "Conflict" } }, { status: 409 })),
    ).rejects.toThrow(/code is unique/);
  });
  it("normalizes valid input and sends image metadata separately from the file", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(Response.json({ data: { id: "created" } }, { status: 201 }));
    vi.stubGlobal("fetch", fetch);
    await expect(
      writeCatalogue("tests", "POST", { code: " test-1 ", name: " Test ", categoryId: "c" }),
    ).resolves.toEqual({ id: "created" });
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
      code: "TEST-1",
      name: "Test",
      categoryId: "c",
    });
  });
});
