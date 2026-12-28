import { requireMongoUrl as resolveMongoUrl, type EnvironmentInput } from "./config";
export { getAppEnvironment } from "./config";

export type DatabaseVariable =
  | "MONGODB_URI"
  | "DATABASE_URL"
  | "DIRECT_URL"
  | "TEST_MONGODB_URI"
  | "TEST_DATABASE_URL";

export function requireMongoUrl(input: EnvironmentInput = process.env) {
  return resolveMongoUrl(input);
}

export function requireDatabaseUrl(name: DatabaseVariable = "MONGODB_URI", input: EnvironmentInput = process.env) {
  if (name === "TEST_MONGODB_URI" || name === "TEST_DATABASE_URL") {
    const candidate = input.TEST_MONGODB_URI?.trim() || input.TEST_DATABASE_URL?.trim();
    return resolveMongoUrl({ ...input, MONGODB_URI: candidate, DATABASE_URL: candidate });
  }
  return resolveMongoUrl(input);
}
