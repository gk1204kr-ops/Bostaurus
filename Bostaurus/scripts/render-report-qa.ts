import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { renderReportPdf } from "../src/server/modules/reporting/pdf";
import type { ReportSnapshot } from "../src/server/modules/reporting/schemas";

const results = Array.from({ length: 18 }, (_, index) => ({
  parameterCode: `SOIL_PARAMETER_${String(index + 1).padStart(2, "0")}`,
  parameterName:
    index === 4
      ? "Available phosphorus with a deliberately longer parameter name"
      : `Soil parameter ${index + 1}`,
  resultType: "NUMERIC" as const,
  displayValue: index % 5 === 0 ? `<${(index + 1) * 1.25}` : `${(index + 1) * 1.25}`,
  numericValue: `${(index + 1) * 1.25}`,
  numericQualifier: index % 5 === 0 ? ("LESS_THAN" as const) : null,
  textValue: null,
  booleanValue: null,
  qualitativeValue: null,
  unit: index % 3 === 0 ? "mg/kg" : "%",
  referenceMin: "1.0000",
  referenceMax: "30.0000",
  referenceText: index === 8 ? "Interpret in relation to crop and field conditions" : null,
  displayOrder: index + 1,
}));

const snapshot: ReportSnapshot = {
  schemaVersion: 1,
  reportNumber: "BL-RPT-2026-000042",
  versionNumber: 2,
  generatedAt: "2026-09-28T10:00:00.000Z",
  laboratory: {
    name: "Bostaurus Lab",
    description: "Agricultural Laboratory Testing & Sample Management",
    address: "Bostaurus Lab, Pune, Maharashtra, India",
    contact: "Customer support: support@bostaurus.example",
  },
  customer: { fullName: "Representative Customer / प्रतिनिधि किसान" },
  booking: { bookingNumber: "BST-2026-000042" },
  sample: {
    sampleIdentifier: "SAMPLE-FIELD-NORTH-042",
    accessionNumber: "BL-ACC-2026-000042",
    barcode: "BL-ACC-2026-000042",
    sampleTypeCode: "SOIL",
    sampleTypeName: "Agricultural soil",
    specimenContainer: "Sealed sample bag",
    receivedQuantity: "500.000",
    quantityUnit: "g",
    condition: "ACCEPTABLE",
    collectedAt: "2026-09-26T04:30:00.000Z",
    receivedAt: "2026-09-27T05:30:00.000Z",
    acceptedAt: "2026-09-27T06:00:00.000Z",
  },
  tests: [
    {
      labTestId: "qa-test-1",
      testCode: "SOIL-CHEM",
      testName: "Comprehensive soil chemistry",
      testVersion: 3,
      completedAt: "2026-09-28T08:30:00.000Z",
      results,
    },
    {
      labTestId: "qa-test-2",
      testCode: "SOIL-TEXTURE",
      testName: "Soil texture analysis",
      testVersion: 1,
      completedAt: "2026-09-28T09:00:00.000Z",
      results: results.slice(0, 7).map((result, index) => ({
        ...result,
        parameterCode: `TEXTURE_${index + 1}`,
        parameterName: `Texture characteristic ${index + 1}`,
      })),
    },
  ],
};

const output = path.resolve("output/pdf/phase-11-report-qa.pdf");
await mkdir(path.dirname(output), { recursive: true });
const bytes = await renderReportPdf(snapshot, {
  verifiedBy: "Bostaurus Super Administrator",
  verifiedAt: new Date("2026-09-28T09:30:00.000Z"),
  publishedAt: new Date("2026-09-28T10:00:00.000Z"),
});
await writeFile(output, bytes);
console.log(output);
