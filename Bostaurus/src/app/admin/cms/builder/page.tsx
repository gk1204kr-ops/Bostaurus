import { requireAnyCmsPageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { getAdminPageCmsWorkspace } from "@/server/modules/cms/page-service";
import { CmsSubnav } from "@/components/cms/cms-subnav";
import { CmsPageBuilder, type BuilderPageSection } from "@/components/cms/cms-page-builder";

export default async function CmsPageBuilderRoute() {
  const actor = await requireAnyCmsPageAccess();
  const workspace = await getAdminPageCmsWorkspace(getPrisma(), actor.id);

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
      <p className="eyebrow">DYNAMIC WEBSITE CMS &amp; SEO</p>
      <div className="page-title">
        <div>
          <h1>Page Builder &amp; SEO Manager</h1>
          <p>
            Manage dynamic sections, upload validated images, preview drafts, reorder content, and
            configure per-page SEO metadata across every website page.
          </p>
        </div>
      </div>
      <CmsSubnav activeHref="/admin/cms/builder" />
      <CmsPageBuilder
        allowedKeys={workspace.allowedKeys}
        configs={workspace.configs}
        sectionsByPage={normalizedSections}
        capabilities={workspace.capabilities}
      />
    </div>
  );
}
