import { requireAnyCmsPageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { getAdminPageCmsWorkspace } from "@/server/modules/cms/page-service";
import { ensureCmsInitialized, getSiteSettings } from "@/server/modules/cms/service";
import { CmsSubnav } from "@/components/cms/cms-subnav";
import { CmsPageBuilder, type BuilderPageSection } from "@/components/cms/cms-page-builder";
import type { LiveCmsBundle, LiveCmsItem } from "@/components/cms/cms-live-page-panel";

function serializeItems<T extends { id: string }>(rows: T[]): LiveCmsItem[] {
  return rows.map((row) => {
    const out: LiveCmsItem = { id: String(row.id) };
    for (const [k, v] of Object.entries(row as unknown as Record<string, unknown>)) {
      if (k === "createdAt" || k === "updatedAt" || k === "id") continue;
      out[k] = v instanceof Date ? v.toISOString() : v;
    }
    return out;
  });
}

export default async function CmsPageBuilderRoute() {
  const actor = await requireAnyCmsPageAccess();
  const db = getPrisma();
  await ensureCmsInitialized(db);

  const [
    workspace,
    settings,
    banners,
    sections,
    sectors,
    blogs,
    news,
    resources,
    certifications,
    faqs,
  ] = await Promise.all([
    getAdminPageCmsWorkspace(db, actor.id),
    getSiteSettings(db),
    db.cmsBanner.findMany({ orderBy: [{ displayOrder: "asc" }, { createdAt: "desc" }] }),
    db.cmsSection.findMany({ orderBy: [{ displayOrder: "asc" }, { createdAt: "desc" }] }),
    db.cmsSector.findMany({ orderBy: [{ displayOrder: "asc" }, { createdAt: "desc" }] }),
    db.cmsBlogPost.findMany({ orderBy: [{ displayOrder: "asc" }, { createdAt: "desc" }] }),
    db.cmsNewsArticle.findMany({ orderBy: [{ displayOrder: "asc" }, { createdAt: "desc" }] }),
    db.cmsResource.findMany({ orderBy: [{ displayOrder: "asc" }, { createdAt: "desc" }] }),
    db.cmsCertification.findMany({ orderBy: [{ displayOrder: "asc" }, { createdAt: "desc" }] }),
    db.cmsFaq.findMany({ orderBy: [{ displayOrder: "asc" }, { createdAt: "desc" }] }),
  ]);

  const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...plainSettings } =
    settings as unknown as Record<string, unknown>;
  void _id;
  void _createdAt;
  void _updatedAt;

  const liveCms: LiveCmsBundle = {
    settings: plainSettings as LiveCmsBundle["settings"],
    banners: serializeItems(banners),
    sections: serializeItems(sections),
    sectors: serializeItems(sectors),
    blogs: serializeItems(blogs),
    news: serializeItems(news),
    resources: serializeItems(resources),
    certifications: serializeItems(certifications),
    faqs: serializeItems(faqs),
  };

  const canManageCoreCms =
    actor.roles.includes("SUPER_ADMIN") || actor.permissions.includes("CMS:MANAGE");

  const normalizedSections = Object.fromEntries(
    Object.entries(workspace.sectionsByPage).map(([pageKey, list]) => [
      pageKey,
      list.map(
        (s): BuilderPageSection => ({
          id: s.id,
          pageKey: s.pageKey,
          sectionType: s.sectionType,
          title: s.title,
          subtitle: s.subtitle,
          description: s.description,
          imageUrl: s.imageUrl,
          imageAlt: s.imageAlt,
          ctaLabel: s.ctaLabel,
          ctaHref: s.ctaHref,
          layoutVariant: s.layoutVariant,
          items: s.items,
          status: s.status,
          isEnabled: s.isEnabled,
          displayOrder: s.displayOrder,
        }),
      ),
    ]),
  );

  return (
    <div className="page-container">
      <p className="eyebrow">WEBSITE STUDIO</p>
      <div className="page-title">
        <div>
          <h1>Website Studio &amp; Page Manager</h1>
          <p>
            Select any page on the left to view &amp; edit its live banners, texts, and cards, add
            new custom sections, or update Search &amp; SEO settings.
          </p>
        </div>
      </div>
      <CmsSubnav activeHref="/admin/cms/builder" />
      <CmsPageBuilder
        allowedKeys={workspace.allowedKeys}
        configs={workspace.configs}
        sectionsByPage={normalizedSections}
        capabilities={workspace.capabilities}
        liveCms={liveCms}
        canManageCoreCms={canManageCoreCms}
      />
    </div>
  );
}
