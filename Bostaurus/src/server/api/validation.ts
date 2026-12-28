import "server-only";
import { z } from "zod";
import { AppError } from "./errors";

export function parseInput<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const fields: Record<string, string[]> = Object.create(null) as Record<string, string[]>;
    for (const issue of result.error.issues) {
      // Fixed messages: schema/custom issue messages can contain untrusted values.
      const path = issue.path.map(String).join(".") || "_root";
      fields[path] = ["Invalid value"];
    }
    throw new AppError("VALIDATION_ERROR", fields);
  }
  return result.data;
}
