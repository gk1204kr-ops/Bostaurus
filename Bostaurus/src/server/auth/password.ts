import bcrypt from "bcryptjs";

export const authPolicy = {
  bcryptCost: 12,
  sessionMs: 72 * 60 * 60 * 1000,
  failureLimit: 5,
  lockoutMs: 15 * 60 * 1000,
} as const;
export function validPassword(value: string): boolean {
  return (
    value.length >= 12 &&
    Buffer.byteLength(value, "utf8") <= 72 &&
    !/^(password|admin|welcome|bostaurus|letmein|qwerty|123456)/i.test(value) &&
    new Set(value).size >= 5
  );
}
export async function hashPassword(value: string) {
  if (!validPassword(value))
    throw new Error(
      "Password must contain at least 12 characters, at most 72 UTF-8 bytes, and must not be a common default",
    );
  return bcrypt.hash(value, authPolicy.bcryptCost);
}
export async function verifyPassword(value: string, hash: string) {
  if (Buffer.byteLength(value, "utf8") > 72) return false;
  return bcrypt.compare(value, hash);
}
