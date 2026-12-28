import path from "node:path";
import { expect, it } from "vitest";
import { LocalReportStorage } from "@/server/modules/reporting/storage";

it("serves the explicit private development PDF fixtures when local runtime files are absent", async () => {
  const storage = new LocalReportStorage(
    path.join(process.cwd(), "output", "missing-demo-storage"),
  );
  const bytes = await storage.get("reports/demo/DEMO-RPT-2026-001.pdf");
  expect(Buffer.from(bytes).subarray(0, 5).toString()).toBe("%PDF-");
  await expect(storage.get("reports/demo/customer-real-report.pdf")).rejects.toThrow();
  await expect(storage.get("reports/demo/../../.env")).rejects.toThrow();
});
