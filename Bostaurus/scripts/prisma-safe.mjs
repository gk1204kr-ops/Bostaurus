import "dotenv/config";
import { spawnSync } from "node:child_process";
const args = process.argv.slice(2);
const allowed = [["validate"], ["migrate", "deploy"], ["migrate", "status"]];
if (!allowed.some((a) => JSON.stringify(a) === JSON.stringify(args)))
  throw new Error("Unsupported database command");
const result = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", ...args], {
  encoding: "utf8",
  timeout: 90000,
});
let output = (result.stdout ?? "") + "\n" + (result.stderr ?? "");
for (const key of [
  "DATABASE_URL",
  "DIRECT_URL",
  "TEST_DATABASE_URL",
  "SEED_SUPER_ADMIN_PASSWORD",
]) {
  const value = process.env[key];
  if (value) output = output.replaceAll(value, "[REDACTED]");
}
output = output.replace(/postgres(?:ql)?:\/\/[^\s"']+/gi, "[REDACTED]");
output = output
  .split("\n")
  .filter((line) => !line.includes('Datasource "db"'))
  .join("\n");
console.info(output.trim());
if (result.error) console.error("Prisma command failed or timed out; details suppressed.");
process.exitCode = result.status ?? 1;
