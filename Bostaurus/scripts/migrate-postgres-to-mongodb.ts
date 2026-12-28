import "dotenv/config";
import dns from "node:dns";
import pg from "pg";
import { Decimal128, MongoClient } from "mongodb";
import { MODEL_LIST, type ModelMeta } from "../src/server/db/schema-meta";
import { seedCmsDefaults } from "./seed-cms-defaults";

function parseMongoUri() {
  const uri = process.env.MONGODB_URI?.trim() || process.env.DATABASE_URL?.trim();
  if (!uri || !/^mongodb(\+srv)?:\/\//i.test(uri)) {
    throw new Error("MONGODB_URI must be set to a valid mongodb:// or mongodb+srv:// URI");
  }
  return uri;
}

function parsePostgresUri() {
  const uri =
    process.env.POSTGRES_SOURCE_URL?.trim() ||
    process.env.DIRECT_URL?.trim() ||
    (process.env.DATABASE_URL?.startsWith("postgres") ? process.env.DATABASE_URL.trim() : "");
  if (!uri || !/^postgres(ql)?:\/\//i.test(uri)) {
    throw new Error("POSTGRES_SOURCE_URL or DIRECT_URL must point to the source PostgreSQL database");
  }
  return uri;
}

function dbNameFromUri(uri: string) {
  try {
    const u = new URL(uri.replace(/^mongodb\+srv:\/\//i, "https://").replace(/^mongodb:\/\//i, "http://"));
    const p = u.pathname.replace(/^\/+/, "").trim();
    if (p) return decodeURIComponent(p);
  } catch {
    // ignore
  }
  return process.env.MONGODB_DB_NAME?.trim() || "bostaurus";
}

function toMongoDoc(meta: ModelMeta, row: Record<string, unknown>) {
  const doc: Record<string, unknown> = {};
  if (meta.primaryKey) {
    doc._id = String(row[meta.primaryKey]);
  } else if (meta.compositePrimaryKey) {
    doc._id = meta.compositePrimaryKey.map((f) => String(row[f] ?? "")).join("::");
  }
  for (const [k, v] of Object.entries(row)) {
    if (meta.primaryKey && k === meta.primaryKey) continue;
    if (v === null || v === undefined) {
      doc[k] = null;
    } else if (meta.decimalFields?.includes(k)) {
      doc[k] = Decimal128.fromString(String(v));
    } else if (meta.dateFields?.includes(k)) {
      doc[k] = v instanceof Date ? v : new Date(String(v));
    } else {
      doc[k] = v;
    }
  }
  return doc;
}

async function migrate() {
  const pgClient = new pg.Client({ connectionString: parsePostgresUri(), connectionTimeoutMillis: 15000 });
  const mongoUri = parseMongoUri();
  const mongoClient = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 15000 });

  await pgClient.connect();
  try {
    await mongoClient.connect();
  } catch (err: unknown) {
    const syscall = typeof err === "object" && err !== null && "syscall" in err ? err.syscall : undefined;
    if (syscall === "querySrv") {
      dns.setServers(["8.8.8.8", "1.1.1.1"]);
      await mongoClient.connect();
    } else {
      throw err;
    }
  }
  const db = mongoClient.db(dbNameFromUri(mongoUri));

  try {
    const coreModels = MODEL_LIST.filter((m) => !m.delegateName.startsWith("cms"));
    for (const meta of coreModels) {
      const tableCheck = await pgClient.query(
        `SELECT to_regclass($1) AS exists`,
        [`public."${meta.collection}"`],
      );
      if (!tableCheck.rows[0]?.exists) continue;
      const res = await pgClient.query(`SELECT * FROM "${meta.collection}"`);
      const coll = db.collection(meta.collection);
      if (res.rows.length > 0) {
        const ops = res.rows.map((row) => {
          const doc = toMongoDoc(meta, row as Record<string, unknown>);
          return {
            replaceOne: {
              filter: { _id: doc._id as never },
              replacement: doc,
              upsert: true,
            },
          };
        });
        await coll.bulkWrite(ops, { ordered: false });
      }
      console.info(`Migrated ${meta.collection}: ${res.rows.length} rows`);
    }

    const sequences = [
      "BookingNumberSequence",
      "SampleIdentifierSequence",
      "AccessionNumberSequence",
      "ReportNumberSequence",
    ];
    for (const seqName of sequences) {
      try {
        const seqRes = await pgClient.query(`SELECT last_value, is_called FROM "${seqName}"`);
        const row = seqRes.rows[0] as { last_value?: unknown; is_called?: boolean } | undefined;
        if (row) {
          const lastVal = Number(row.last_value ?? 0);
          const seqVal = row.is_called ? lastVal : Math.max(0, lastVal - 1);
          await db.collection("Counter").updateOne(
            { _id: seqName as unknown as never },
            { $max: { seq: seqVal } },
            { upsert: true },
          );
          console.info(`Synced counter ${seqName}: ${seqVal}`);
        }
      } catch {
        console.warn(`Sequence ${seqName} not found in source DB; skipping`);
      }
    }

    for (const meta of MODEL_LIST) {
      if (!meta.indexes?.length) continue;
      const coll = db.collection(meta.collection);
      for (const idx of meta.indexes) {
        try {
          await coll.createIndex(idx.key, idx.options ?? {});
        } catch (err: unknown) {
          const code = typeof err === "object" && err !== null && "code" in err ? err.code : undefined;
          if (code !== 85 && code !== 86) throw err;
        }
      }
    }
    await db.collection("DistributedLock").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });

    await seedCmsDefaults(db);
    console.info("PostgreSQL -> MongoDB migration and CMS seeding completed successfully.");
  } finally {
    await pgClient.end();
    await mongoClient.close();
  }
}

if (process.argv[1]?.endsWith("migrate-postgres-to-mongodb.ts")) {
  migrate().catch((err) => {
    console.error("Migration failed:", err);
    process.exitCode = 1;
  });
}
