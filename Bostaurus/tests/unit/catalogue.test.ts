import { describe, expect, it } from "vitest";
import {
  catalogueCategorySchema,
  packageItemSchema,
  priceSchema,
  testParameterSchema,
  testVersionSchema,
} from "@/server/modules/catalogue/schemas";

describe("catalogue validation", () => {
  it("normalizes stable catalogue codes", () => {
    expect(catalogueCategorySchema.parse({ code: " soil-basic ", name: "Soil" }).code).toBe(
      "SOIL-BASIC",
    );
  });
  it("rejects invalid effective price intervals and floating-money notation", () => {
    expect(priceSchema.safeParse({ amount: "1e3", effectiveFrom: new Date() }).success).toBe(false);
    expect(
      priceSchema.safeParse({
        amount: "100.00",
        effectiveFrom: "2026-01-02",
        effectiveTo: "2026-01-01",
      }).success,
    ).toBe(false);
  });
  it("requires a physical sample type and valid turnaround", () => {
    expect(
      testVersionSchema.safeParse({ sampleTypeId: "sample", turnaroundHours: 0 }).success,
    ).toBe(false);
    expect(
      testVersionSchema.parse({ sampleTypeId: "sample", turnaroundHours: 24 }).sampleTypeId,
    ).toBe("sample");
  });
  it("prevents inverted numeric parameter reference ranges", () => {
    expect(
      testParameterSchema.safeParse({
        parameterDefinitionId: "p",
        referenceMin: "7",
        referenceMax: "6",
      }).success,
    ).toBe(false);
    expect(
      testParameterSchema.safeParse({
        parameterDefinitionId: "p",
        decimalPrecision: 7,
      }).success,
    ).toBe(false);
  });
  it("accepts one explicitly ordered package item only", () => {
    expect(packageItemSchema.parse({ testId: "test", displayOrder: 2 })).toEqual({
      testId: "test",
      displayOrder: 2,
    });
  });
});
