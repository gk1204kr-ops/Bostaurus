import "server-only";
import { Prisma } from "@/server/db/types";
import { AppError } from "@/server/api/errors";
import type { z } from "zod";
import { bookingCreateSchema, bookingDefinitionSnapshotSchema } from "./schemas";

type Selection = z.infer<typeof bookingCreateSchema>;

function cents(amount: Prisma.Decimal) {
  const value = amount.mul(100).toNumber();
  if (!Number.isSafeInteger(value) || value < 0) throw new AppError("BOOKING_SELECTION_INVALID");
  return value;
}

function money(value: number) {
  return new Prisma.Decimal(value).div(100).toFixed(2);
}

export async function resolveSelection(
  tx: Prisma.TransactionClient,
  selection: Selection,
  now: Date,
) {
  const priceFilter = {
    where: {
      isActive: true,
      effectiveFrom: { lte: now },
      OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
    },
    orderBy: { effectiveFrom: "desc" as const },
    take: 1,
  };
  const packages = await tx.testPackage.findMany({
    where: { id: { in: selection.packageIds }, isActive: true },
    include: {
      items: { orderBy: { displayOrder: "asc" }, select: { testId: true } },
      prices: priceFilter,
    },
  });
  if (packages.length !== selection.packageIds.length)
    throw new AppError("BOOKING_SELECTION_INVALID");
  const packageById = new Map(packages.map((item) => [item.id, item]));
  const allIds = [...selection.testIds];
  for (const id of selection.packageIds) {
    const bookedPackage = packageById.get(id)!;
    if (!bookedPackage.items.length || !bookedPackage.prices[0])
      throw new AppError("BOOKING_SELECTION_INVALID");
    allIds.push(...bookedPackage.items.map((item) => item.testId));
  }
  // One entitlement per test. Overlap between direct tests or packages is rejected,
  // rather than silently charging twice or changing the purchased package.
  if (new Set(allIds).size !== allIds.length) throw new AppError("BOOKING_SELECTION_INVALID");

  const tests = await tx.test.findMany({
    where: { id: { in: allIds }, isActive: true, category: { isActive: true } },
    include: {
      category: true,
      versions: {
        where: { status: "PUBLISHED", sampleType: { isActive: true } },
        orderBy: { versionNumber: "desc" },
        take: 1,
        include: {
          sampleType: true,
          parameters: {
            orderBy: { displayOrder: "asc" },
            include: { parameterDefinition: true },
          },
        },
      },
      prices: priceFilter,
    },
  });
  if (tests.length !== allIds.length || tests.some((item) => !item.versions[0]))
    throw new AppError("BOOKING_SELECTION_INVALID");
  const testById = new Map(tests.map((item) => [item.id, item]));
  let currency: string | null = null;
  let subtotalCents = 0;
  const items: Prisma.BookingItemCreateManyBookingInput[] = [];
  function addAmount(amount: Prisma.Decimal, nextCurrency: string) {
    if (!/^[A-Z]{3}$/.test(nextCurrency) || (currency && currency !== nextCurrency))
      throw new AppError("BOOKING_SELECTION_INVALID");
    currency = nextCurrency;
    subtotalCents += cents(amount);
    if (!Number.isSafeInteger(subtotalCents)) throw new AppError("BOOKING_SELECTION_INVALID");
  }
  function appendTest(
    testId: string,
    unitCents: number,
    unitCurrency: string,
    source?: { id: string; code: string; name: string; amount: Prisma.Decimal },
  ) {
    const test = testById.get(testId);
    if (!test) throw new AppError("BOOKING_SELECTION_INVALID");
    const version = test.versions[0];
    if (version.parameters.some((parameter) => (parameter.decimalPrecision ?? 0) > 6))
      throw new AppError("BOOKING_SELECTION_INVALID");
    const definitionSnapshot = bookingDefinitionSnapshotSchema.parse({
      schemaVersion: 1,
      category: { code: test.category.code, name: test.category.name },
      description: version.description,
      sampleType: { code: version.sampleType.code, name: version.sampleType.name },
      sampleQuantity: version.sampleQuantity?.toString() ?? null,
      sampleQuantityUnit: version.sampleQuantityUnit,
      sampleInstructions: version.sampleInstructions,
      customerInstructions: version.customerInstructions,
      turnaroundHours: version.turnaroundHours,
      methodReference: version.methodReference,
      parameters: version.parameters.map((parameter) => ({
        parameterDefinitionId: parameter.parameterDefinitionId,
        code: parameter.parameterDefinition.code,
        name: parameter.parameterDefinition.name,
        resultType: parameter.parameterDefinition.resultType,
        unit: parameter.unit ?? parameter.parameterDefinition.defaultUnit,
        isRequired: parameter.isRequired,
        decimalPrecision: parameter.decimalPrecision,
        referenceMin: parameter.referenceMin?.toString() ?? null,
        referenceMax: parameter.referenceMax?.toString() ?? null,
        referenceText: parameter.referenceText,
        displayOrder: parameter.displayOrder,
      })),
    });
    items.push({
      testId: test.id,
      testVersionId: version.id,
      sourcePackageId: source?.id ?? null,
      testCodeSnapshot: test.code,
      testNameSnapshot: test.name,
      sourcePackageCodeSnapshot: source?.code ?? null,
      sourcePackageNameSnapshot: source?.name ?? null,
      sourcePackagePriceSnapshot: source?.amount.toFixed(2) ?? null,
      definitionSnapshot,
      unitPrice: money(unitCents),
      currency: unitCurrency,
      displayOrder: items.length,
    });
  }

  for (const id of selection.testIds) {
    const price = testById.get(id)?.prices[0];
    if (!price) throw new AppError("BOOKING_SELECTION_INVALID");
    addAmount(price.amount, price.currency);
    appendTest(id, cents(price.amount), price.currency);
  }
  for (const id of selection.packageIds) {
    const bookedPackage = packageById.get(id)!;
    const price = bookedPackage.prices[0];
    addAmount(price.amount, price.currency);
    const total = cents(price.amount);
    const each = Math.floor(total / bookedPackage.items.length);
    const remainder = total % bookedPackage.items.length;
    bookedPackage.items.forEach((entry, index) => {
      appendTest(entry.testId, each + (index < remainder ? 1 : 0), price.currency, {
        id: bookedPackage.id,
        code: bookedPackage.code,
        name: bookedPackage.name,
        amount: price.amount,
      });
    });
  }
  if (!items.length || !currency) throw new AppError("BOOKING_SELECTION_INVALID");
  return { items, subtotal: money(subtotalCents), currency };
}
