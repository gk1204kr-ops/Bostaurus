import { describe, expect, it } from "vitest";
import { labTestQuerySchema, saveLabResultsSchema } from "@/server/modules/laboratory/schemas";

describe("laboratory input contracts", () => {
  it("treats empty optional work-queue filters as absent", () => {
    expect(
      labTestQuerySchema.parse({ zoneId: "", status: "", dateFrom: "", dateTo: "" }),
    ).toMatchObject({
      page: 1,
      pageSize: 30,
      zoneId: undefined,
      status: undefined,
      dateFrom: undefined,
      dateTo: undefined,
    });
  });

  it("bounds numeric storage and rejects duplicate parameter submissions", () => {
    expect(() =>
      saveLabResultsSchema.parse({
        parameters: [{ parameterId: "parameter", numericValue: "1234567890123.1" }],
      }),
    ).toThrow();
    expect(() =>
      saveLabResultsSchema.parse({
        parameters: [
          { parameterId: "parameter", numericValue: "1.2" },
          { parameterId: "parameter", numericValue: "2.3" },
        ],
      }),
    ).toThrow();
    expect(() =>
      saveLabResultsSchema.parse({
        parameters: [{ parameterId: "parameter", numericValue: "1.2", textValue: "duplicate" }],
      }),
    ).toThrow();
    expect(saveLabResultsSchema.parse({ parameters: [] })).toEqual({ parameters: [] });
  });
});
