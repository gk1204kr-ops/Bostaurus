import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const path = new URL("../.env", import.meta.url);
let content = await readFile(path, "utf8");
const values = {
  OTP_DEV_BYPASS: "true",
  OTP_DEV_CODE: String(randomBytes(4).readUInt32BE(0) % 1_000_000).padStart(6, "0"),
  OTP_HASH_KEY: randomBytes(32).toString("hex"),
};
for (const [key, generated] of Object.entries(values)) {
  const pattern = new RegExp("^" + key + "=(.*)$", "m");
  const current = content.match(pattern)?.[1];
  const value = current || generated;
  content = pattern.test(content)
    ? content.replace(pattern, key + "=" + value)
    : content.trimEnd() + "\n" + key + "=" + value + "\n";
}
await writeFile(path, content);
console.info("Phase 4 development OTP configuration saved in .env.");
