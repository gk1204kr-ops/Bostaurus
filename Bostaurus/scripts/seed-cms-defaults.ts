import "dotenv/config";
import dns from "node:dns";
import type { Db } from "mongodb";
import { MongoClient } from "mongodb";
import {
  DEFAULT_BANNERS,
  DEFAULT_BLOG_POSTS,
  DEFAULT_CERTIFICATIONS,
  DEFAULT_FAQS,
  DEFAULT_NEWS,
  DEFAULT_RESOURCES,
  DEFAULT_SECTIONS,
  DEFAULT_SECTORS,
  DEFAULT_SITE_SETTINGS,
} from "../src/server/modules/cms/defaults";

export async function seedCmsDefaults(db: Db) {
  const now = new Date();
  const settingsColl = db.collection("CmsSiteSettings");
  const existingSettings = await settingsColl.findOne({ _id: DEFAULT_SITE_SETTINGS.id as unknown as never });

  if (!existingSettings) {
    await settingsColl.updateOne(
      { _id: DEFAULT_SITE_SETTINGS.id as unknown as never },
      {
        $setOnInsert: {
          ...Object.fromEntries(Object.entries(DEFAULT_SITE_SETTINGS).filter(([k]) => k !== "id")),
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true },
    );
  } else {
    const missingFields: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(DEFAULT_SITE_SETTINGS)) {
      if (key === "id") continue;
      if (existingSettings[key] === undefined) {
        missingFields[key] = value;
      }
    }
    if (Object.keys(missingFields).length) {
      await settingsColl.updateOne(
        { _id: DEFAULT_SITE_SETTINGS.id as unknown as never },
        { $set: { ...missingFields, updatedAt: now } },
      );
    }
  }

  const collections: Array<[string, Array<Record<string, unknown>>]> = [
    ["CmsBanner", DEFAULT_BANNERS],
    ["CmsSection", DEFAULT_SECTIONS],
    ["CmsSector", DEFAULT_SECTORS],
    ["CmsBlogPost", DEFAULT_BLOG_POSTS],
    ["CmsNewsArticle", DEFAULT_NEWS],
    ["CmsResource", DEFAULT_RESOURCES],
    ["CmsCertification", DEFAULT_CERTIFICATIONS],
    ["CmsFaq", DEFAULT_FAQS],
  ];

  for (const [name, items] of collections) {
    const coll = db.collection(name);
    for (const item of items) {
      const { id, ...rest } = item;
      await coll.updateOne(
        { _id: id as unknown as never },
        { $setOnInsert: { ...rest, createdAt: now, updatedAt: now } },
        { upsert: true },
      );
    }
  }
}

if (process.argv[1]?.endsWith("seed-cms-defaults.ts")) {
  const uri = process.env.MONGODB_URI?.trim() || process.env.DATABASE_URL?.trim();
  if (!uri || !/^mongodb(\+srv)?:\/\//i.test(uri)) {
    console.error("MONGODB_URI is required");
    process.exit(1);
  }
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  try {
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
    const u = new URL(uri.replace(/^mongodb\+srv:\/\//i, "https://").replace(/^mongodb:\/\//i, "http://"));
    const dbName = u.pathname.replace(/^\/+/, "").trim() || "bostaurus";
    await seedCmsDefaults(client.db(dbName));
    console.info("CMS defaults seeded successfully.");
  } finally {
    await client.close();
  }
}
