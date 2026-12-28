import { z } from "zod";
import {
  catalogueCategorySchema,
  catalogueTestSchema,
  packageItemSchema,
  packageSchema,
  parameterSchema,
  priceSchema,
  priceUpdateSchema,
  sampleTypeSchema,
  testParameterSchema,
  testVersionSchema,
} from "@/server/modules/catalogue/schemas";
import { validateCatalogueImage } from "@/contracts/catalogue-image";

const labels: Record<string, string> = {
  code: "Code",
  name: "Name",
  categoryId: "Category",
  imageUrl: "Image URL",
  imagePublicId: "Image identifier",
  description: "Description",
  displayOrder: "Display order",
  sampleTypeId: "Sample type",
  sampleQuantity: "Sample quantity",
  sampleQuantityUnit: "Quantity unit",
  sampleInstructions: "Laboratory instructions",
  customerInstructions: "Customer instructions",
  turnaroundHours: "Turnaround hours",
  methodReference: "Method reference",
  parameterDefinitionId: "Parameter",
  decimalPrecision: "Decimal precision",
  referenceMin: "Reference minimum",
  referenceMax: "Reference maximum",
  referenceText: "Reference text",
  unit: "Unit",
  defaultUnit: "Default unit",
  resultType: "Result type",
  testId: "Test",
  amount: "Amount",
  currency: "Currency",
  effectiveFrom: "Effective start",
  effectiveTo: "Effective end",
  image: "Test image",
};

export function validateCatalogueInput(path: string, body: unknown) {
  let schema: z.ZodType | undefined;
  if (/\/active$/.test(path)) schema = z.strictObject({ isActive: z.boolean() });
  else if (/^test-versions\/[^/]+\/parameters$/.test(path)) schema = testParameterSchema;
  else if (/^tests\/[^/]+\/versions$/.test(path)) schema = testVersionSchema;
  else if (/\/prices$/.test(path)) schema = priceSchema;
  else if (/^(test|package)-prices\/[^/]+$/.test(path)) schema = priceUpdateSchema;
  else if (/^packages\/[^/]+\/items$/.test(path)) schema = packageItemSchema;
  else {
    const schemas: Record<string, z.ZodType> = {
      tests: catalogueTestSchema,
      categories: catalogueCategorySchema,
      "sample-types": sampleTypeSchema,
      parameters: parameterSchema,
      packages: packageSchema,
    };
    if (path.split("/").length <= 2) schema = schemas[path.split("/")[0]];
  }
  if (!schema) return body;
  const result = schema.safeParse(body);
  if (!result.success)
    throw new Error(
      result.error.issues
        .map((issue) => `${labels[String(issue.path[0])] ?? "Field"}: ${issue.message}`)
        .join(" "),
    );
  return result.data;
}

export async function readCatalogueResponse(response: Response) {
  let payload: { data?: unknown; error?: { message?: string; fields?: Record<string, string[]> } };
  try {
    const value: unknown = await response.json();
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error();
    payload = z
      .object({
        data: z.unknown().optional(),
        error: z
          .object({
            message: z.string().optional(),
            fields: z.record(z.string(), z.array(z.string())).optional(),
          })
          .optional(),
      })
      .parse(value);
  } catch {
    if (response.status === 413)
      throw new Error("Test image is too large. Choose a JPG, PNG, or WebP image up to 3 MB.");
    if (response.status === 401 || response.redirected)
      throw new Error("Your session has expired. Sign in again before saving.");
    throw new Error(
      `The server could not complete the request (HTTP ${response.status}). Please try again. Your entries have been kept.`,
    );
  }
  if (!response.ok) {
    if (response.status === 413)
      throw new Error("Test image is too large. Choose an image up to 3 MB.");
    if (response.status === 401)
      throw new Error("Your session has expired. Sign in again before saving.");
    if (response.status === 409)
      throw new Error(
        "This record conflicts with existing data. Check that the code is unique and the record is still editable.",
      );
    const fields = payload.error?.fields;
    const details = fields
      ? Object.entries(fields)
          .map(
            ([key, errors]) =>
              `${labels[key] ?? "Field"}: ${Array.isArray(errors) ? errors.join(", ") : "Invalid value"}`,
          )
          .join(" ")
      : "";
    throw new Error(details || payload.error?.message || "Unable to save. Please try again.");
  }
  if (!("data" in payload))
    throw new Error(
      "The server returned an unexpected response. Refresh the page before trying again.",
    );
  return payload.data;
}

export async function writeCatalogue(path: string, method: string, body?: unknown) {
  const input = body === undefined ? undefined : validateCatalogueInput(path, body);
  const response = await fetch(`/api/v1/admin/catalogue/${path}`, {
    method,
    headers: input === undefined ? undefined : { "Content-Type": "application/json" },
    body: input === undefined ? undefined : JSON.stringify(input),
  });
  return readCatalogueResponse(response);
}

export async function uploadTestImage(file: File) {
  validateCatalogueImage(file);
  const body = new FormData();
  body.set("image", file);
  const response = await fetch("/api/v1/admin/catalogue/images", { method: "POST", body });
  return z
    .object({ imageUrl: z.url(), imagePublicId: z.string().min(1) })
    .parse(await readCatalogueResponse(response));
}
