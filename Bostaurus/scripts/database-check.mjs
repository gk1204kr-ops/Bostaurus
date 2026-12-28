import "dotenv/config";
import dns from "node:dns";
import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI?.trim() || process.env.DATABASE_URL?.trim();
if (!uri || !/^mongodb(\+srv)?:\/\//i.test(uri)) {
  console.error("MONGODB_URI connectivity: FAIL (missing valid MongoDB URI)");
  process.exit(1);
}

const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
try {
  try {
    await client.connect();
  } catch (err) {
    if (err && typeof err === "object" && "syscall" in err && err.syscall === "querySrv") {
      dns.setServers(["8.8.8.8", "1.1.1.1"]);
      await client.connect();
    } else {
      throw err;
    }
  }
  const dbName = (() => {
    try {
      const u = new URL(uri.replace(/^mongodb\+srv:\/\//i, "https://").replace(/^mongodb:\/\//i, "http://"));
      return u.pathname.replace(/^\/+/, "").trim() || "bostaurus";
    } catch {
      return "bostaurus";
    }
  })();
  const db = client.db(dbName);
  await db.command({ ping: 1 });
  const collections = await db.listCollections().toArray();
  console.info("MONGODB connectivity: PASS");
  console.info("Collections: " + collections.map((c) => c.name).sort().join(", "));
} catch {
  console.error("MONGODB connectivity: FAIL");
  process.exitCode = 1;
} finally {
  await client.close();
}
