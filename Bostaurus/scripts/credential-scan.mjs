import "dotenv/config";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
const secrets = [
  "DATABASE_URL",
  "DIRECT_URL",
  "TEST_DATABASE_URL",
  "SEED_SUPER_ADMIN_PASSWORD",
  "BOSTAURUS_SUPER_ADMIN_PASSWORD",
  "DEV_SUPER_ADMIN_PASSWORD",
  "DEV_ADMIN_PASSWORD",
  "DEV_LAB_ASSISTANT_PASSWORD",
  "OTP_DEV_CODE",
  "OTP_HASH_KEY",
  "OTP_HTTP_API_KEY",
  "RAZORPAY_KEY_SECRET",
  "RAZORPAY_WEBHOOK_SECRET",
  "PAYMENT_TEST_SECRET",
  "REPORT_S3_SECRET_ACCESS_KEY",
  "FIREBASE_SERVICE_ACCOUNT_JSON",
]
  .map((k) => process.env[k])
  .filter(Boolean);
for (const key of ["DATABASE_URL", "DIRECT_URL", "TEST_DATABASE_URL"]) {
  if (process.env[key]) secrets.push(decodeURIComponent(new URL(process.env[key]).password));
}
const excluded = new Set([
  "node_modules",
  ".cache",
  ".git",
  ".next",
  "artifacts",
  "coverage",
  "var",
]);
let files = 0;
const matches = [];
async function scan(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (excluded.has(entry.name) || entry.name === ".env") continue;
    const name = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await scan(name);
      continue;
    }
    if (!entry.isFile()) continue;
    const body = await readFile(name);
    files++;
    if (secrets.some((s) => s && body.includes(Buffer.from(s))))
      matches.push(path.relative(process.cwd(), name));
  }
}
await scan(process.cwd());
console.info(
  "Credential scan: " +
    (matches.length ? "FAIL" : "PASS") +
    "; " +
    files +
    " files checked; " +
    matches.length +
    " matching files.",
);
if (matches.length) {
  console.info(matches.join("\n"));
  process.exitCode = 1;
}
