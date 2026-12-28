import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import { createMongoDbClient } from "@/server/db/mongo-client";
import { PrismaClient } from "@/server/db/types";
import { repairDemoRecords } from "./demo-records";

const db = createMongoDbClient();
try {
  const now = new Date();
  const tests = await db.test.findMany({
    where: { isActive: true },
    include: { category: true, prices: { orderBy: { effectiveFrom: "desc" } } },
  });
  const missing = tests.filter(
    (test) =>
      !test.prices.some(
        (price) =>
          price.isActive &&
          price.effectiveFrom <= now &&
          (!price.effectiveTo || price.effectiveTo > now),
      ),
  );
  const prices = missing.map((test) => {
    const peer = tests.find(
      (candidate) =>
        candidate.categoryId === test.categoryId &&
        candidate.prices.some(
          (price) =>
            price.isActive &&
            price.effectiveFrom <= now &&
            (!price.effectiveTo || price.effectiveTo > now),
        ),
    );
    const price = peer?.prices.find(
      (price) =>
        price.isActive &&
        price.effectiveFrom <= now &&
        (!price.effectiveTo || price.effectiveTo > now),
    );
    const defaultPrice = /water/i.test(test.name + test.category.name)
      ? "599.00"
      : /feed/i.test(test.name + test.category.name)
        ? "799.00"
        : "499.00";
    return {
      testId: test.id,
      code: test.code,
      amount: price?.amount.toFixed(2) ?? defaultPrice,
      currency: price?.currency ?? "INR",
      effectiveTo:
        test.prices.filter((price) => price.isActive && price.effectiveFrom > now).at(-1)
          ?.effectiveFrom ?? null,
    };
  });
  await mkdir("output/app-repair", { recursive: true });
  const backup = await db.booking.findMany({
    where: { items: { some: { id: { startsWith: "demo-booking-item-" } } } },
    include: { items: true, reports: { include: { versions: true } } },
  });
  await writeFile(
    `output/app-repair/demo-records-backup-${Date.now()}.json`,
    JSON.stringify(backup, null, 2),
  );
  console.info(
    JSON.stringify(
      { missingPrices: prices, mode: process.argv.includes("--apply") ? "apply" : "inspect" },
      null,
      2,
    ),
  );
  if (process.argv.includes("--apply")) {
    const result = await db.$transaction(
      async (tx) => {
        await tx.$lock("script-lock");
        for (const price of prices) {
          await tx.testPrice.create({
            data: {
              testId: price.testId,
              amount: price.amount,
              currency: price.currency,
              effectiveFrom: now,
              effectiveTo: price.effectiveTo,
              isActive: true,
            },
          });
        }
        const repaired = await repairDemoRecords(tx);
        await tx.auditLog.create({
          data: {
            action: "APP_DEMO_DATA_REPAIRED",
            resourceType: "Catalogue",
            metadata: { missingPriceDefaults: prices, ...repaired },
          },
        });
        return repaired;
      },
      { maxWait: 30000, timeout: 300000 },
    );
    console.info(JSON.stringify({ ...result, pricesAdded: prices.length }));
  }
} finally {
  await db.$disconnect();
}
