import "server-only";
import { createMongoDbClient } from "./mongo-client";
import type { DbClient } from "./types";

const globalDatabase = globalThis as unknown as { bostaurusMongoDbClient?: DbClient };
let productionClient: DbClient | undefined;

// Lazy: importing this module never validates credentials or connects to MongoDB.
export function getPrisma(): DbClient {
  if (process.env.APP_ENV === "test") {
    throw new Error("Use an explicitly isolated integration database client in tests");
  }
  if (process.env.APP_ENV === "production") {
    if (!productionClient) productionClient = createMongoDbClient();
    return productionClient;
  }
  if (!globalDatabase.bostaurusMongoDbClient) {
    globalDatabase.bostaurusMongoDbClient = createMongoDbClient();
  }
  return globalDatabase.bostaurusMongoDbClient;
}

export const getDb = getPrisma;
