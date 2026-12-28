import dns from "node:dns";
import { MongoClient, type Db } from "mongodb";
import { getAppEnvironment, requireMongoUrl } from "@/server/env";
import { MODEL_LIST } from "./schema-meta";

type MongoGlobalState = {
  client?: MongoClient;
  db?: Db;
  dbName?: string;
  supportsTransactions?: boolean;
  indexesEnsured?: Promise<void>;
};

const globalMongo = globalThis as unknown as { bostaurusMongo?: MongoGlobalState };

function state(): MongoGlobalState {
  if (!globalMongo.bostaurusMongo) {
    globalMongo.bostaurusMongo = {};
  }
  return globalMongo.bostaurusMongo;
}

function resolveDbName(uri: string): string {
  try {
    const parsed = new URL(uri);
    const pathName = parsed.pathname.replace(/^\/+/, "").trim();
    if (pathName) return decodeURIComponent(pathName);
  } catch {
    // Fallback below
  }
  return process.env.MONGODB_DB_NAME?.trim() || "bostaurus";
}

async function ensureIndexes(db: Db) {
  await Promise.all([
    ...MODEL_LIST.map(async (meta) => {
      if (!meta.indexes?.length) return;
      const collection = db.collection(meta.collection);
      await Promise.all(
        meta.indexes.map(async (idx) => {
          try {
            await collection.createIndex(idx.key, idx.options ?? {});
          } catch (error) {
            // Ignore harmless index option mismatches on existing indexes during hot reload;
            // real connectivity errors still surface on queries.
            const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
            if (code !== 85 && code !== 86) throw error;
          }
        }),
      );
    }),
    db
      .collection("DistributedLock")
      .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]);
}

export async function getMongoContext(): Promise<{
  client: MongoClient;
  db: Db;
  supportsTransactions: boolean;
}> {
  const environment = getAppEnvironment();
  if (environment === "test") {
    throw new Error("Use an explicitly isolated integration database client in tests");
  }
  const uri = requireMongoUrl();
  const s = state();
  if (!s.client) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
    });
    try {
      await client.connect();
    } catch (error: unknown) {
      const syscall =
        typeof error === "object" && error !== null && "syscall" in error ? error.syscall : undefined;
      if (syscall === "querySrv") {
        dns.setServers(["8.8.8.8", "1.1.1.1"]);
        await client.connect();
      } else {
        throw error;
      }
    }
    const dbName = resolveDbName(uri);
    const db = client.db(dbName);
    let supportsTransactions = false;
    try {
      const hello = await db.admin().command({ hello: 1 });
      supportsTransactions = Boolean(hello.setName || hello.msg === "isdbgrid");
    } catch {
      supportsTransactions = false;
    }
    s.client = client;
    s.db = db;
    s.dbName = dbName;
    s.supportsTransactions = supportsTransactions;
    if (process.env.MONGODB_ENSURE_INDEXES === "true") {
      s.indexesEnsured = ensureIndexes(db);
    }
  }
  if (s.indexesEnsured) {
    await s.indexesEnsured;
  }
  return {
    client: s.client,
    db: s.db!,
    supportsTransactions: Boolean(s.supportsTransactions),
  };
}

export async function disconnectMongo() {
  const s = state();
  if (s.client) {
    await s.client.close();
    s.client = undefined;
    s.db = undefined;
    s.indexesEnsured = undefined;
  }
}
