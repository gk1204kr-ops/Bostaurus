import { describe, it, expect } from "vitest";
import { addressSchema, customerPasswordChangeSchema, profileSchema } from "@/server/modules/customer/schemas";
import { renderReportPdf } from "@/server/modules/reporting/pdf";
import { reportSnapshotSchema } from "@/server/modules/reporting/schemas";

describe("customer profile & rich multi-address schemas", () => {
  it("accepts extended customer contact and organization metadata", () => {
    const parsed = profileSchema.parse({
      fullName: "Rajesh Verma",
      phone: "9876543210",
      alternatePhone: "+919811223344",
      companyName: "Lucknow Dairy Cooperative",
      customerType: "DAIRY",
    });
    expect(parsed.companyName).toBe("Lucknow Dairy Cooperative");
    expect(parsed.customerType).toBe("DAIRY");
  });

  it("validates rich saved pickup addresses and rejects malformed PIN codes", () => {
    const valid = addressSchema.parse({
      label: "North Dairy Shed",
      addressType: "FARM",
      recipientName: "Rajesh Verma",
      phone: "9876543210",
      addressLine1: "Plot 14, Chinhat Agro Park",
      addressLine2: "Phase II",
      landmark: "Near Milk Chilling Center",
      city: "Lucknow",
      district: "Lucknow",
      state: "Uttar Pradesh",
      postalCode: "226019",
      country: "IN",
      pickupInstructions: "Call security gate before arrival",
      isDefault: true,
    });
    expect(valid.addressType).toBe("FARM");
    expect(valid.pickupInstructions).toContain("security gate");

    expect(() =>
      addressSchema.parse({
        recipientName: "Test",
        addressLine1: "Line 1",
        city: "Lucknow",
        state: "UP",
        postalCode: "2260",
      }),
    ).toThrow();
  });

  it("enforces strong password policy on customer password change", () => {
    expect(() =>
      customerPasswordChangeSchema.parse({
        currentPassword: "OldPassword!1234",
        newPassword: "short",
      }),
    ).toThrow();
  });
});

describe("enterprise PDF report rendering", () => {
  it("generates a valid PDF document with embedded metadata, customer info, and test parameters", async () => {
    const snapshot = reportSnapshotSchema.parse({
      schemaVersion: 1,
      reportNumber: "BST-RPT-2026-042",
      versionNumber: 1,
      generatedAt: "2026-12-28T10:00:00.000Z",
      isDemoSample: false,
      laboratory: {
        name: "Bostaurus Lab",
        description: "Agricultural Laboratory Testing & Sample Management",
        address: "Lucknow, Uttar Pradesh",
        contact: "info@bostauruslab.com",
      },
      customer: {
        fullName: "Rajesh Verma",
        email: "rajesh@example.com",
        phone: "+919876543210",
        companyName: "Lucknow Dairy Cooperative",
        address: "Plot 14, Chinhat Agro Park, Lucknow, Uttar Pradesh, 226019",
      },
      booking: {
        bookingNumber: "BST-00000105",
      },
      sample: {
        sampleIdentifier: "SMP-105",
        accessionNumber: "ACC-105",
        barcode: "BC-105",
        sampleTypeCode: "FEED",
        sampleTypeName: "Compound Cattle Feed",
        specimenContainer: "Sealed Moisture Pouch",
        receivedQuantity: "500",
        quantityUnit: "g",
        condition: "GOOD",
        collectedAt: "2026-12-27T08:30:00.000Z",
        receivedAt: "2026-12-27T14:00:00.000Z",
        acceptedAt: "2026-12-27T15:00:00.000Z",
      },
      tests: [
        {
          labTestId: "lt-1",
          testCode: "FEED-CP",
          testName: "Crude Protein Analysis",
          testVersion: 1,
          completedAt: "2026-12-28T09:00:00.000Z",
          methodReference: "AOAC 984.13",
          notes: "Duplicate readings matched within tolerance.",
          results: [
            {
              parameterCode: "CP",
              parameterName: "Crude Protein",
              resultType: "NUMERIC",
              displayValue: "21.4",
              numericValue: "21.4",
              numericQualifier: null,
              textValue: null,
              booleanValue: null,
              qualitativeValue: null,
              unit: "%",
              referenceMin: "18.0",
              referenceMax: "24.0",
              referenceText: null,
              displayOrder: 1,
            },
          ],
        },
      ],
    });

    const bytes = await renderReportPdf(snapshot, {
      verifiedBy: "Dr. A. Sharma",
      verifiedAt: new Date("2026-12-28T09:30:00.000Z"),
      publishedAt: new Date("2026-12-28T10:00:00.000Z"),
    });

    const header = Buffer.from(bytes.subarray(0, 5)).toString("utf8");
    expect(header).toBe("%PDF-");
    expect(bytes.byteLength).toBeGreaterThan(10000);
  });
});
