import "server-only";
import type { CmsPageSectionRecord, DbClient } from "@/server/db/types";
import { AppError } from "@/server/api/errors";
import { parseInput } from "@/server/api/validation";
import { loadAccess } from "@/server/auth/access";
import { authorizeCms, canAccessCmsPage } from "@/server/authorization/policy";
import {
  CMS_PAGE_DEFAULTS,
  CMS_PAGE_KEYS,
  cmsPageKeySchema,
  cmsPageSectionInputSchema,
  cmsPageSectionPatchSchema,
  cmsPageSeoSchema,
  cmsReorderSchema,
  validateSectionContentRequirements,
  type CmsPageKey,
} from "./page-schemas";

let pagesSeededPromise: Promise<void> | null = null;

export async function ensurePageConfigsInitialized(db: DbClient) {
  if (pagesSeededPromise) return pagesSeededPromise;
  pagesSeededPromise = (async () => {
    const existing = await db.cmsPageConfig.findMany({ select: { pageKey: true } });
    const existingKeys = new Set(existing.map((e) => e.pageKey));
    const missing = CMS_PAGE_KEYS.filter((k) => !existingKeys.has(k));
    if (missing.length > 0) {
      await db.cmsPageConfig.createMany({
        data: missing.map((pageKey) => ({
          pageKey,
          label: CMS_PAGE_DEFAULTS[pageKey].label,
          routePath: CMS_PAGE_DEFAULTS[pageKey].routePath,
          metaTitle: CMS_PAGE_DEFAULTS[pageKey].metaTitle,
          metaDescription: CMS_PAGE_DEFAULTS[pageKey].metaDescription,
          canonicalPath: CMS_PAGE_DEFAULTS[pageKey].routePath,
          ogTitle: CMS_PAGE_DEFAULTS[pageKey].metaTitle,
          ogDescription: CMS_PAGE_DEFAULTS[pageKey].metaDescription,
          noIndex: false,
        })),
        skipDuplicates: true,
      });
    }
  })().catch((err) => {
    pagesSeededPromise = null;
    throw err;
  });
  return pagesSeededPromise;
}

function buildSnapshot(section: {
  sectionType: CmsPageSectionRecord["sectionType"];
  title: string;
  subtitle: string | null;
  description: string | null;
  imageUrl: string | null;
  imageAlt: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  layoutVariant: string | null;
  items: unknown;
}) {
  return {
    sectionType: section.sectionType,
    title: section.title,
    subtitle: section.subtitle,
    description: section.description,
    imageUrl: section.imageUrl,
    imageAlt: section.imageAlt,
    ctaLabel: section.ctaLabel,
    ctaHref: section.ctaHref,
    layoutVariant: section.layoutVariant,
    items: Array.isArray(section.items) ? section.items : [],
  };
}

export async function getAdminPageCmsWorkspace(db: DbClient, actorId: string) {
  const actor = await loadAccess(db, actorId);
  if (!actor || !actor.isActive) throw new AppError("FORBIDDEN");
  const hasAnyCms =
    actor.roles.includes("SUPER_ADMIN") ||
    actor.permissions.some((p) => p.startsWith("CMS:"));
  if (!hasAnyCms) throw new AppError("FORBIDDEN");

  await ensurePageConfigsInitialized(db);
  const allowedKeys = CMS_PAGE_KEYS.filter((key) => canAccessCmsPage(actor, key));

  const [configs, sections] = await Promise.all([
    db.cmsPageConfig.findMany({ where: { pageKey: { in: allowedKeys } } }),
    db.cmsPageSection.findMany({
      where: { pageKey: { in: allowedKeys } },
      orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  const configMap = Object.fromEntries(configs.map((c) => [c.pageKey, c]));
  const sectionsByPage: Record<string, CmsPageSectionRecord[]> = {};
  for (const key of allowedKeys) sectionsByPage[key] = [];
  for (const sec of sections) {
    if (sectionsByPage[sec.pageKey]) sectionsByPage[sec.pageKey].push(sec);
  }

  const has = (perm: string) =>
    actor.roles.includes("SUPER_ADMIN") ||
    actor.permissions.includes("CMS:MANAGE") ||
    actor.permissions.includes(perm);

  return {
    allowedKeys,
    configs: configMap,
    sectionsByPage,
    capabilities: {
      canCreate: has("CMS:SECTION_CREATE"),
      canEdit: has("CMS:SECTION_EDIT"),
      canDelete: has("CMS:SECTION_DELETE"),
      canUpload: has("CMS:IMAGE_UPLOAD"),
      canPublish: has("CMS:PUBLISH"),
      canSeo: has("CMS:SEO"),
    },
  };
}

export async function updatePageSeo(
  db: DbClient,
  actorId: string,
  pageKeyRaw: string,
  raw: unknown,
  requestId: string,
) {
  const pageKey = parseInput(cmsPageKeySchema, pageKeyRaw);
  const actor = await loadAccess(db, actorId);
  authorizeCms(actor, pageKey, "CMS:SEO");
  const input = parseInput(cmsPageSeoSchema, raw);
  await ensurePageConfigsInitialized(db);

  const meta = CMS_PAGE_DEFAULTS[pageKey];
  const updated = await db.cmsPageConfig.upsert({
    where: { pageKey },
    create: {
      pageKey,
      label: meta.label,
      routePath: meta.routePath,
      ...input,
      updatedByUserId: actorId,
    },
    update: {
      ...input,
      updatedByUserId: actorId,
    },
  });
  await db.auditLog.create({
    data: {
      actorUserId: actorId,
      action: "CMS_PAGE_SEO_UPDATED",
      resourceType: "CmsPageConfig",
      resourceId: pageKey,
      requestId,
    },
  });
  return updated;
}

export async function createPageSection(
  db: DbClient,
  actorId: string,
  pageKeyRaw: string,
  raw: unknown,
  requestId: string,
) {
  const pageKey = parseInput(cmsPageKeySchema, pageKeyRaw);
  const actor = await loadAccess(db, actorId);
  authorizeCms(actor, pageKey, "CMS:SECTION_CREATE");
  const input = parseInput(cmsPageSectionInputSchema, raw);
  if (input.publishNow) {
    authorizeCms(actor, pageKey, "CMS:PUBLISH");
  }
  validateSectionContentRequirements(input);

  const existingCount = await db.cmsPageSection.count({ where: { pageKey } });
  const now = new Date();
  const snapshot = buildSnapshot({
    sectionType: input.sectionType,
    title: input.title,
    subtitle: input.subtitle,
    description: input.description,
    imageUrl: input.imageUrl,
    imageAlt: input.imageAlt,
    ctaLabel: input.ctaLabel,
    ctaHref: input.ctaHref,
    layoutVariant: input.layoutVariant,
    items: input.items,
  });

  const created = await db.cmsPageSection.create({
    data: {
      pageKey,
      sectionType: input.sectionType,
      title: input.title,
      subtitle: input.subtitle,
      description: input.description,
      imageUrl: input.imageUrl,
      imageAlt: input.imageAlt,
      ctaLabel: input.ctaLabel,
      ctaHref: input.ctaHref,
      layoutVariant: input.layoutVariant,
      items: input.items,
      isEnabled: input.isEnabled,
      displayOrder: input.displayOrder ?? existingCount,
      status: input.publishNow ? "PUBLISHED" : "DRAFT",
      publishedSnapshot: input.publishNow ? snapshot : null,
      publishedAt: input.publishNow ? now : null,
      updatedByUserId: actorId,
    },
  });

  await db.auditLog.create({
    data: {
      actorUserId: actorId,
      action: input.publishNow ? "CMS_PAGE_SECTION_CREATED_PUBLISHED" : "CMS_PAGE_SECTION_CREATED",
      resourceType: "CmsPageSection",
      resourceId: created.id,
      requestId,
      metadata: { pageKey, sectionType: input.sectionType },
    },
  });
  return created;
}

export async function updatePageSection(
  db: DbClient,
  actorId: string,
  pageKeyRaw: string,
  id: string,
  raw: unknown,
  requestId: string,
) {
  const pageKey = parseInput(cmsPageKeySchema, pageKeyRaw);
  const actor = await loadAccess(db, actorId);
  authorizeCms(actor, pageKey, "CMS:SECTION_EDIT");
  const patch = parseInput(cmsPageSectionPatchSchema, raw);
  if (patch.publishNow) {
    authorizeCms(actor, pageKey, "CMS:PUBLISH");
  }

  const existing = await db.cmsPageSection.findFirst({ where: { id, pageKey } });
  if (!existing) throw new AppError("NOT_FOUND");

  const merged = {
    sectionType: patch.sectionType ?? existing.sectionType,
    title: patch.title ?? existing.title,
    subtitle: patch.subtitle !== undefined ? patch.subtitle : existing.subtitle,
    description: patch.description !== undefined ? patch.description : existing.description,
    imageUrl: patch.imageUrl !== undefined ? patch.imageUrl : existing.imageUrl,
    imageAlt: patch.imageAlt !== undefined ? patch.imageAlt : existing.imageAlt,
    ctaLabel: patch.ctaLabel !== undefined ? patch.ctaLabel : existing.ctaLabel,
    ctaHref: patch.ctaHref !== undefined ? patch.ctaHref : existing.ctaHref,
    layoutVariant: patch.layoutVariant ?? existing.layoutVariant ?? "IMAGE_RIGHT",
    items: (patch.items ?? (Array.isArray(existing.items) ? existing.items : [])) as CmsSectionItemShape[],
  };

  validateSectionContentRequirements(merged);

  const shouldPublish = Boolean(patch.publishNow);
  const now = new Date();
  const nextSnapshot = shouldPublish ? buildSnapshot(merged) : existing.publishedSnapshot;

  const updated = await db.cmsPageSection.update({
    where: { id },
    data: {
      ...merged,
      ...(patch.isEnabled !== undefined ? { isEnabled: patch.isEnabled } : {}),
      ...(patch.displayOrder !== undefined ? { displayOrder: patch.displayOrder } : {}),
      status: shouldPublish ? "PUBLISHED" : "DRAFT",
      publishedSnapshot: nextSnapshot,
      ...(shouldPublish ? { publishedAt: now } : {}),
      updatedByUserId: actorId,
    },
  });

  await db.auditLog.create({
    data: {
      actorUserId: actorId,
      action: shouldPublish ? "CMS_PAGE_SECTION_PUBLISHED" : "CMS_PAGE_SECTION_UPDATED",
      resourceType: "CmsPageSection",
      resourceId: id,
      requestId,
      metadata: { pageKey, sectionType: merged.sectionType },
    },
  });
  return updated;
}

type CmsSectionItemShape = {
  title: string;
  description: string;
  imageUrl: string;
  imageAlt: string;
  badge: string;
  ctaLabel: string;
  ctaHref: string;
};

export async function publishPageSection(
  db: DbClient,
  actorId: string,
  pageKeyRaw: string,
  id: string,
  requestId: string,
) {
  const pageKey = parseInput(cmsPageKeySchema, pageKeyRaw);
  const actor = await loadAccess(db, actorId);
  authorizeCms(actor, pageKey, "CMS:PUBLISH");

  const existing = await db.cmsPageSection.findFirst({ where: { id, pageKey } });
  if (!existing) throw new AppError("NOT_FOUND");

  validateSectionContentRequirements({
    sectionType: existing.sectionType,
    title: existing.title,
    imageUrl: existing.imageUrl,
    imageAlt: existing.imageAlt,
    ctaLabel: existing.ctaLabel,
    ctaHref: existing.ctaHref,
    items: (Array.isArray(existing.items) ? existing.items : []) as CmsSectionItemShape[],
  });

  const updated = await db.cmsPageSection.update({
    where: { id },
    data: {
      status: "PUBLISHED",
      publishedSnapshot: buildSnapshot(existing),
      publishedAt: new Date(),
      updatedByUserId: actorId,
    },
  });

  await db.auditLog.create({
    data: {
      actorUserId: actorId,
      action: "CMS_PAGE_SECTION_PUBLISHED",
      resourceType: "CmsPageSection",
      resourceId: id,
      requestId,
      metadata: { pageKey },
    },
  });
  return updated;
}

export async function deletePageSection(
  db: DbClient,
  actorId: string,
  pageKeyRaw: string,
  id: string,
  requestId: string,
) {
  const pageKey = parseInput(cmsPageKeySchema, pageKeyRaw);
  const actor = await loadAccess(db, actorId);
  authorizeCms(actor, pageKey, "CMS:SECTION_DELETE");

  const existing = await db.cmsPageSection.findFirst({ where: { id, pageKey } });
  if (!existing) throw new AppError("NOT_FOUND");

  await db.cmsPageSection.delete({ where: { id } });
  await db.auditLog.create({
    data: {
      actorUserId: actorId,
      action: "CMS_PAGE_SECTION_DELETED",
      resourceType: "CmsPageSection",
      resourceId: id,
      requestId,
      metadata: { pageKey, title: existing.title },
    },
  });
  return { id, deleted: true };
}

export async function reorderPageSections(
  db: DbClient,
  actorId: string,
  pageKeyRaw: string,
  raw: unknown,
  requestId: string,
) {
  const pageKey = parseInput(cmsPageKeySchema, pageKeyRaw);
  const actor = await loadAccess(db, actorId);
  authorizeCms(actor, pageKey, "CMS:SECTION_EDIT");
  const { sectionIds } = parseInput(cmsReorderSchema, raw);

  const existing = await db.cmsPageSection.findMany({
    where: { pageKey },
    orderBy: [{ displayOrder: "asc" }],
  });
  const validIds = new Set(existing.map((s) => s.id));
  const ordered = sectionIds.filter((id) => validIds.has(id));
  const remaining = existing.map((s) => s.id).filter((id) => !ordered.includes(id));
  const finalOrder = [...ordered, ...remaining];

  await Promise.all(
    finalOrder.map((sectionId, idx) =>
      db.cmsPageSection.update({
        where: { id: sectionId },
        data: { displayOrder: idx, updatedByUserId: actorId },
      }),
    ),
  );

  await db.auditLog.create({
    data: {
      actorUserId: actorId,
      action: "CMS_PAGE_SECTIONS_REORDERED",
      resourceType: "CmsPageConfig",
      resourceId: pageKey,
      requestId,
      metadata: { orderCount: finalOrder.length },
    },
  });
  return { pageKey, sectionIds: finalOrder };
}

export async function getPublicPageCmsData(db: DbClient) {
  await ensurePageConfigsInitialized(db);
  const [configs, sections] = await Promise.all([
    db.cmsPageConfig.findMany({}),
    db.cmsPageSection.findMany({
      where: { isEnabled: true, publishedSnapshot: { not: null } },
      orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  const pageConfigs = Object.fromEntries(configs.map((c) => [c.pageKey, c]));
  const pageSections: Record<string, Array<Record<string, unknown>>> = {};
  for (const key of CMS_PAGE_KEYS) pageSections[key] = [];

  for (const sec of sections) {
    if (!sec.publishedSnapshot || typeof sec.publishedSnapshot !== "object") continue;
    const key = sec.pageKey as CmsPageKey;
    if (!pageSections[key]) pageSections[key] = [];
    pageSections[key].push({
      id: sec.id,
      pageKey: sec.pageKey,
      displayOrder: sec.displayOrder,
      ...(sec.publishedSnapshot as Record<string, unknown>),
    });
  }

  return { pageConfigs, pageSections };
}
