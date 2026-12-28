import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { listCmsItems } from "@/server/modules/cms/service";
import { CmsCrudManager, type CmsTabConfig } from "@/components/cms/cms-crud-manager";
import { CmsSubnav } from "@/components/cms/cms-subnav";

export default async function CmsContentPage() {
  const actor = await requirePageAccess("CMS:VIEW");
  const db = getPrisma();
  const canManage = actor.permissions.includes("CMS:MANAGE");
  const [banners, sections] = await Promise.all([
    listCmsItems(db, actor.id, "banners", { page: 1, pageSize: 100 }),
    listCmsItems(db, actor.id, "sections", { page: 1, pageSize: 100 }),
  ]);

  const tabs: CmsTabConfig[] = [
    {
      kind: "banners",
      label: "Promo Banners",
      items: banners.items,
      columns: [
        { key: "imageUrl", label: "Image" },
        { key: "title", label: "Banner Title" },
        { key: "badge", label: "Badge" },
        { key: "targetSurface", label: "Surface" },
        { key: "ctaLabel", label: "CTA" },
      ],
      fields: [
        { name: "title", label: "Title", required: true, maxLength: 140 },
        { name: "badge", label: "Badge (optional)", placeholder: "MOST POPULAR", maxLength: 40 },
        {
          name: "targetSurface",
          label: "Target Surface",
          type: "select",
          options: [
            { value: "BOTH", label: "Web & Mobile App" },
            { value: "MOBILE", label: "Mobile App Only" },
            { value: "WEB", label: "Public Website Only" },
          ],
          defaultValue: "BOTH",
        },
        { name: "displayOrder", label: "Display Order", type: "number", defaultValue: 0, min: 0, max: 9999, step: 1 },
        { name: "subtitle", label: "Subtitle", type: "textarea", required: true, maxLength: 320 },
        { name: "imageUrl", label: "Banner Image", type: "image", required: true, maxLength: 500 },
        { name: "ctaLabel", label: "CTA Button Text", placeholder: "Explore Packages", maxLength: 60 },
        { name: "ctaHref", label: "CTA Target Link", placeholder: "/services", maxLength: 240 },
        { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
      ],
    },
    {
      kind: "sections",
      label: "Homepage & About Sections",
      items: sections.items,
      columns: [
        { key: "kind", label: "Block Type" },
        { key: "title", label: "Title" },
        { key: "subtitle", label: "Subtitle" },
        { key: "icon", label: "Icon" },
      ],
      fields: [
        {
          name: "kind",
          label: "Section Block Type",
          type: "select",
          options: [
            { value: "BENEFIT", label: "Home Benefit Card" },
            { value: "PROCESS_STEP", label: "How It Works Step" },
            { value: "WHY_CHOOSE", label: "Why Choose Bullet" },
            { value: "STAT", label: "About Stats Strip" },
            { value: "SERVICE_HIGHLIGHT", label: "Service Highlight" },
          ],
          defaultValue: "BENEFIT",
        },
        { name: "title", label: "Title", required: true, maxLength: 140 },
        { name: "subtitle", label: "Subtitle", maxLength: 240 },
        { name: "icon", label: "Icon Key", placeholder: "check / microscope / shield / clock", maxLength: 40 },
        { name: "displayOrder", label: "Display Order", type: "number", defaultValue: 0, min: 0, max: 9999, step: 1 },
        { name: "description", label: "Description", type: "textarea", maxLength: 600 },
        { name: "imageUrl", label: "Optional Image", type: "image", maxLength: 500 },
        { name: "ctaLabel", label: "Optional CTA Text", maxLength: 60 },
        { name: "ctaHref", label: "Optional CTA Link", maxLength: 240 },
        { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
      ],
    },
  ];

  return (
    <div className="page-container">
      <p className="eyebrow">CONTENT MANAGEMENT SYSTEM</p>
      <h1>Banners &amp; Sections</h1>
      <p>
        Control homepage promotional carousels, mobile app banners, benefit cards, and process steps.
      </p>
      <CmsSubnav activeHref="/admin/cms/content" />
      <CmsCrudManager tabs={tabs} canManage={canManage} />
    </div>
  );
}
