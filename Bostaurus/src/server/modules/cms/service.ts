import "server-only";
import { z } from "zod";
import type { DbClient } from "@/server/db/types";
import { AppError } from "@/server/api/errors";
import { parseInput } from "@/server/api/validation";
import { authorize } from "@/server/authorization/policy";
import { loadAccess } from "@/server/auth/access";
import { listPackages, listTests } from "@/server/modules/catalogue/service";
import { getPublicPageCmsData } from "./page-service";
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
} from "./defaults";
import {
  cmsBannerSchema,
  cmsBlogPostSchema,
  cmsCertificationSchema,
  cmsEnquiryStatusSchema,
  cmsFaqSchema,
  cmsListQuerySchema,
  cmsNewsArticleSchema,
  cmsResourceKindSchema,
  cmsResourceSchema,
  cmsSectionSchema,
  cmsSectorSchema,
  cmsSiteSettingsPatchSchema,
  publicEnquirySchema,
  type CmsResourceKind,
} from "./schemas";

const kindConfig = {
  banners: { delegate: "cmsBanner", schema: cmsBannerSchema, searchFields: ["title", "subtitle", "badge"] },
  sections: { delegate: "cmsSection", schema: cmsSectionSchema, searchFields: ["title", "subtitle", "kind"] },
  sectors: { delegate: "cmsSector", schema: cmsSectorSchema, searchFields: ["title", "subtitle", "slug"] },
  blogs: { delegate: "cmsBlogPost", schema: cmsBlogPostSchema, searchFields: ["title", "category", "summary"] },
  news: { delegate: "cmsNewsArticle", schema: cmsNewsArticleSchema, searchFields: ["title", "summary"] },
  resources: { delegate: "cmsResource", schema: cmsResourceSchema, searchFields: ["title", "category", "description"] },
  certifications: { delegate: "cmsCertification", schema: cmsCertificationSchema, searchFields: ["title", "summary", "tabGroup"] },
  faqs: { delegate: "cmsFaq", schema: cmsFaqSchema, searchFields: ["question", "answer", "category"] },
} as const;

let cmsInitializedPromise: Promise<void> | null = null;

export async function ensureCmsInitialized(db: DbClient) {
  if (cmsInitializedPromise) {
    return cmsInitializedPromise;
  }
  cmsInitializedPromise = (async () => {
    const existingSettings = await db.cmsSiteSettings.findUnique({ where: { id: "default" } });
    if (!existingSettings) {
      await db.cmsSiteSettings.create({ data: DEFAULT_SITE_SETTINGS });
    }
    const defaultsByCollection: Array<[string, Array<Record<string, unknown>>]> = [
      ["cmsBanner", DEFAULT_BANNERS],
      ["cmsSection", DEFAULT_SECTIONS],
      ["cmsSector", DEFAULT_SECTORS],
      ["cmsBlogPost", DEFAULT_BLOG_POSTS],
      ["cmsNewsArticle", DEFAULT_NEWS],
      ["cmsResource", DEFAULT_RESOURCES],
      ["cmsCertification", DEFAULT_CERTIFICATIONS],
      ["cmsFaq", DEFAULT_FAQS],
    ];
    await Promise.all(
      defaultsByCollection.map(async ([delegate, items]) => {
        const count = await db[delegate].count();
        if (count === 0) {
          await db[delegate].createMany({ data: items, skipDuplicates: true });
        }
      }),
    );
  })().catch((err) => {
    cmsInitializedPromise = null;
    throw err;
  });
  return cmsInitializedPromise;
}

export async function getSiteSettings(db: DbClient) {
  await ensureCmsInitialized(db);
  return db.cmsSiteSettings.findUniqueOrThrow({ where: { id: "default" } });
}

export async function updateSiteSettings(
  db: DbClient,
  actorId: string,
  raw: unknown,
  requestId: string,
) {
  authorize(await loadAccess(db, actorId), "CMS:MANAGE");
  const patch = parseInput(cmsSiteSettingsPatchSchema, raw);
  await ensureCmsInitialized(db);
  const existing = await db.cmsSiteSettings.findUnique({ where: { id: "default" } });
  const merged = {
    ...DEFAULT_SITE_SETTINGS,
    ...(existing ?? {}),
    ...patch,
    id: "default",
  };
  const updated = await db.cmsSiteSettings.upsert({
    where: { id: "default" },
    create: merged,
    update: patch,
  });
  await db.auditLog.create({
    data: {
      actorUserId: actorId,
      action: "CMS_SETTINGS_UPDATED",
      resourceType: "CmsSiteSettings",
      resourceId: "default",
      requestId,
    },
  });
  return updated;
}

export async function listCmsItems(
  db: DbClient,
  actorId: string,
  kindRaw: string,
  rawQuery: unknown,
) {
  authorize(await loadAccess(db, actorId), "CMS:VIEW");
  await ensureCmsInitialized(db);
  const kind = parseInput(cmsResourceKindSchema, kindRaw);
  const query = parseInput(cmsListQuerySchema, rawQuery);
  const cfg = kindConfig[kind];
  const where = query.search
    ? {
        OR: cfg.searchFields.map((field) => ({
          [field]: { contains: query.search, mode: "insensitive" },
        })),
      }
    : {};
  const [items, total] = await db.$transaction([
    db[cfg.delegate].findMany({
      where,
      orderBy: [{ displayOrder: "asc" }, { createdAt: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    db[cfg.delegate].count({ where }),
  ]);
  return {
    kind,
    items: items as unknown as Array<{ id: string; [key: string]: unknown }>,
    pagination: { page: query.page, pageSize: query.pageSize, total },
  };
}

export async function saveCmsItem(
  db: DbClient,
  actorId: string,
  kindRaw: string,
  id: string | undefined,
  raw: unknown,
  requestId: string,
) {
  authorize(await loadAccess(db, actorId), "CMS:MANAGE");
  await ensureCmsInitialized(db);
  const kind: CmsResourceKind = parseInput(cmsResourceKindSchema, kindRaw);
  const cfg = kindConfig[kind];
  const data = parseInput(cfg.schema as z.ZodTypeAny, raw) as Record<string, unknown>;
  try {
    const saved = id
      ? await db[cfg.delegate].update({ where: { id }, data })
      : await db[cfg.delegate].create({ data });
    await db.auditLog.create({
      data: {
        actorUserId: actorId,
        action: id ? `CMS_${kind.toUpperCase()}_UPDATED` : `CMS_${kind.toUpperCase()}_CREATED`,
        resourceType: cfg.delegate,
        resourceId: saved.id,
        requestId,
      },
    });
    return saved;
  } catch (error: unknown) {
    const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    if (code === "P2002") throw new AppError("CONFLICT");
    if (code === "P2025") throw new AppError("NOT_FOUND");
    throw error;
  }
}

export async function deleteCmsItem(
  db: DbClient,
  actorId: string,
  kindRaw: string,
  id: string,
  requestId: string,
) {
  authorize(await loadAccess(db, actorId), "CMS:MANAGE");
  const kind = parseInput(cmsResourceKindSchema, kindRaw);
  const cfg = kindConfig[kind];
  try {
    await db[cfg.delegate].delete({ where: { id } });
  } catch (error: unknown) {
    const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    if (code === "P2025") throw new AppError("NOT_FOUND");
    throw error;
  }
  await db.auditLog.create({
    data: {
      actorUserId: actorId,
      action: `CMS_${kind.toUpperCase()}_DELETED`,
      resourceType: cfg.delegate,
      resourceId: id,
      requestId,
    },
  });
  return { deleted: true, id };
}

export async function listEnquiries(db: DbClient, actorId: string, rawQuery: unknown) {
  authorize(await loadAccess(db, actorId), "CMS:VIEW");
  const query = parseInput(cmsListQuerySchema, rawQuery);
  const where = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: "insensitive" } },
            { email: { contains: query.search, mode: "insensitive" } },
            { subject: { contains: query.search, mode: "insensitive" } },
            { message: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [items, total] = await db.$transaction([
    db.cmsEnquiry.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    db.cmsEnquiry.count({ where }),
  ]);
  return { items, pagination: { page: query.page, pageSize: query.pageSize, total } };
}

export async function updateEnquiry(
  db: DbClient,
  actorId: string,
  id: string,
  raw: unknown,
  requestId: string,
) {
  authorize(await loadAccess(db, actorId), "CMS:MANAGE");
  const input = parseInput(cmsEnquiryStatusSchema, raw);
  try {
    const updated = await db.cmsEnquiry.update({ where: { id }, data: input });
    await db.auditLog.create({
      data: {
        actorUserId: actorId,
        action: "CMS_ENQUIRY_UPDATED",
        resourceType: "CmsEnquiry",
        resourceId: id,
        requestId,
      },
    });
    return updated;
  } catch (error: unknown) {
    const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    if (code === "P2025") throw new AppError("NOT_FOUND");
    throw error;
  }
}

export async function submitPublicEnquiry(db: DbClient, raw: unknown) {
  const input = parseInput(publicEnquirySchema, raw);
  const created = await db.cmsEnquiry.create({
    data: { ...input, status: "NEW" },
  });
  return { id: created.id, status: created.status, createdAt: created.createdAt };
}

export async function getPublicCmsBundle(db: DbClient, surface?: string) {
  await ensureCmsInitialized(db);
  const surfaceFilter =
    surface === "MOBILE"
      ? { isActive: true, targetSurface: { in: ["MOBILE", "BOTH"] } }
      : surface === "WEB"
        ? { isActive: true, targetSurface: { in: ["WEB", "BOTH"] } }
        : { isActive: true };
  const [settings, banners, sections, sectors, blogPosts, newsArticles, resources, certifications, faqs, categories, tests, packages, pageCms] =
    await Promise.all([
      db.cmsSiteSettings.findUniqueOrThrow({ where: { id: "default" } }),
      db.cmsBanner.findMany({ where: surfaceFilter, orderBy: [{ displayOrder: "asc" }] }),
      db.cmsSection.findMany({ where: { isActive: true }, orderBy: [{ displayOrder: "asc" }] }),
      db.cmsSector.findMany({ where: { isActive: true }, orderBy: [{ displayOrder: "asc" }] }),
      db.cmsBlogPost.findMany({ where: { isPublished: true }, orderBy: [{ displayOrder: "asc" }] }),
      db.cmsNewsArticle.findMany({ where: { isPublished: true }, orderBy: [{ displayOrder: "asc" }] }),
      db.cmsResource.findMany({ where: { isActive: true }, orderBy: [{ displayOrder: "asc" }] }),
      db.cmsCertification.findMany({ where: { isActive: true }, orderBy: [{ displayOrder: "asc" }] }),
      db.cmsFaq.findMany({ where: { isActive: true }, orderBy: [{ displayOrder: "asc" }] }),
      db.testCategory.findMany({ where: { isActive: true }, orderBy: [{ displayOrder: "asc" }, { name: "asc" }] }),
      listTests(db, null, {}, true),
      listPackages(db, null, {}, true),
      getPublicPageCmsData(db),
    ]);

  return {
    settings,
    banners,
    sections,
    sectors,
    blogPosts,
    newsArticles,
    resources,
    certifications,
    faqs,
    catalogue: { categories, tests, packages },
    pageConfigs: pageCms.pageConfigs,
    pageSections: pageCms.pageSections,
  };
}

export async function getPublicBlogBySlug(db: DbClient, slug: string) {
  await ensureCmsInitialized(db);
  const post = await db.cmsBlogPost.findFirst({ where: { slug, isPublished: true } });
  if (!post) throw new AppError("NOT_FOUND");
  return post;
}

export async function getPublicNewsBySlug(db: DbClient, slug: string) {
  await ensureCmsInitialized(db);
  const article = await db.cmsNewsArticle.findFirst({ where: { slug, isPublished: true } });
  if (!article) throw new AppError("NOT_FOUND");
  return article;
}

export async function trackPublicSampleOrBooking(db: DbClient, codeRaw: string, emailRaw?: string) {
  const code = codeRaw.trim().toUpperCase();
  if (!code || code.length < 3 || code.length > 64 || !/^[A-Z0-9-]+$/.test(code)) {
    throw new AppError("VALIDATION_ERROR", {
      code: ["Enter a valid booking number or sample ID (letters, numbers, and hyphens only)."],
    });
  }
  const normalizedEmail = emailRaw?.trim().toLowerCase() ?? "";
  if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new AppError("VALIDATION_ERROR", {
      email: ["Enter a valid email address."],
    });
  }
  // Safe public lookup: never expose customer PII (phone/address/email); return only milestone progress.
  let booking = await db.booking.findFirst({
    where: { bookingNumber: code },
    include: {
      shipment: true,
      samples: { include: { labTests: true } },
      reports: { include: { currentPublishedVersion: true } },
      customer: { include: { customerProfile: true } },
    },
  });
  if (!booking) {
    const sample = await db.sample.findFirst({
      where: {
        OR: [{ sampleIdentifier: code }, { accessionNumber: code }, { barcode: code }],
      },
      include: {
        booking: {
          include: {
            shipment: true,
            samples: { include: { labTests: true } },
            reports: { include: { currentPublishedVersion: true } },
            customer: { include: { customerProfile: true } },
          },
        },
      },
    });
    booking = sample?.booking ?? null;
  }
  if (!booking) throw new AppError("NOT_FOUND");
  if (normalizedEmail) {
    const acctEmail = (booking.customer?.customerProfile?.email ?? booking.customer?.email ?? "")
      .trim()
      .toLowerCase();
    if (acctEmail && acctEmail !== normalizedEmail) {
      throw new AppError("NOT_FOUND");
    }
  }

  const samples = booking.samples ?? [];
  const labTests = samples.flatMap((s) => s.labTests ?? []);
  const publishedReport = (booking.reports ?? []).find(
    (r) => r.currentPublishedVersion?.status === "PUBLISHED",
  );

  const milestones = [
    {
      key: "BOOKED",
      label: "Booking Confirmed",
      completed: ["CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(booking.status),
      timestamp: booking.confirmedAt ?? booking.createdAt,
    },
    {
      key: "COLLECTION",
      label: "Sample Logistics",
      completed: Boolean(
        booking.shipment &&
          ["PICKED_UP", "IN_TRANSIT", "DELIVERED", "RECEIVED"].includes(booking.shipment.status),
      ),
      timestamp: booking.shipment?.pickedUpAt ?? booking.shipment?.scheduledPickupAt ?? null,
    },
    {
      key: "INTAKE",
      label: "Received at Laboratory",
      completed: samples.some((s) => ["RECEIVED", "ACCEPTED"].includes(s.status)),
      timestamp: samples.find((s) => s.receivedAt)?.receivedAt ?? null,
    },
    {
      key: "TESTING",
      label: "Laboratory Analysis",
      completed: labTests.some((t) => t.status === "COMPLETED"),
      active: labTests.some((t) =>
        ["QUEUED", "IN_PROGRESS", "RESULTS_ENTERED", "SUBMITTED_FOR_REVIEW"].includes(t.status),
      ),
      timestamp: labTests.find((t) => t.completedAt)?.completedAt ?? null,
    },
    {
      key: "REPORT",
      label: "Digital Report Published",
      completed: Boolean(publishedReport),
      timestamp: publishedReport?.currentPublishedVersion?.publishedAt ?? null,
    },
  ];

  return {
    bookingNumber: booking.bookingNumber,
    status: booking.status,
    sampleCount: samples.length,
    reportAvailable: Boolean(publishedReport),
    reportNumber: publishedReport?.reportNumber ?? null,
    updatedAt: booking.updatedAt,
    milestones,
  };
}
