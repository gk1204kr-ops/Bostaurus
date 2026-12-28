import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { listCmsItems } from "@/server/modules/cms/service";
import { CmsCrudManager, type CmsTabConfig } from "@/components/cms/cms-crud-manager";
import { CmsSubnav } from "@/components/cms/cms-subnav";

export default async function CmsPagesDirectoryPage() {
  const actor = await requirePageAccess("CMS:VIEW");
  const db = getPrisma();
  const canManage = actor.permissions.includes("CMS:MANAGE");
  const [sectors, certifications, faqs] = await Promise.all([
    listCmsItems(db, actor.id, "sectors", { page: 1, pageSize: 100 }),
    listCmsItems(db, actor.id, "certifications", { page: 1, pageSize: 100 }),
    listCmsItems(db, actor.id, "faqs", { page: 1, pageSize: 100 }),
  ]);

  const tabs: CmsTabConfig[] = [
    {
      kind: "sectors",
      label: "Industries & Sectors",
      items: sectors.items,
      columns: [
        { key: "imageUrl", label: "Image" },
        { key: "title", label: "Sector" },
        { key: "subtitle", label: "Tagline" },
        { key: "featuredOnHome", label: "Home Strip" },
      ],
      fields: [
        { name: "title", label: "Sector Name", required: true, maxLength: 120 },
        { name: "slug", label: "Slug (lowercase-hyphen)", required: true, maxLength: 120 },
        { name: "subtitle", label: "Short Subtitle", maxLength: 200 },
        { name: "displayOrder", label: "Display Order", type: "number", defaultValue: 0, min: 0, max: 9999, step: 1 },
        { name: "description", label: "Description", type: "textarea", maxLength: 1000 },
        { name: "imageUrl", label: "Sector Image", type: "image", maxLength: 500 },
        { name: "featuredOnHome", label: "Show on Homepage", type: "checkbox", defaultValue: false },
        { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
      ],
    },
    {
      kind: "certifications",
      label: "Certifications & Standards",
      items: certifications.items,
      columns: [
        { key: "title", label: "Certification" },
        { key: "tabGroup", label: "Tab Group" },
        { key: "badge", label: "Badge" },
      ],
      fields: [
        { name: "title", label: "Title", required: true, maxLength: 140 },
        {
          name: "tabGroup",
          label: "Tab Group",
          type: "select",
          options: [
            { value: "PLANS", label: "Plans" },
            { value: "RESOURCES", label: "Resources" },
            { value: "DOWNLOADS", label: "Downloads" },
          ],
          defaultValue: "PLANS",
        },
        { name: "badge", label: "Badge", maxLength: 60, placeholder: "ISO-ALIGNED QA" },
        { name: "documentUrl", label: "Document / Request URL", maxLength: 500 },
        { name: "displayOrder", label: "Display Order", type: "number", defaultValue: 0, min: 0, max: 9999, step: 1 },
        { name: "summary", label: "Summary", type: "textarea", required: true, maxLength: 400 },
        { name: "details", label: "Detailed Notes", type: "textarea", maxLength: 2000 },
        { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
      ],
    },
    {
      kind: "faqs",
      label: "FAQs",
      items: faqs.items,
      columns: [
        { key: "category", label: "Category" },
        { key: "question", label: "Question" },
        { key: "answer", label: "Answer" },
      ],
      fields: [
        { name: "category", label: "Category", required: true, maxLength: 60, defaultValue: "General" },
        { name: "displayOrder", label: "Display Order", type: "number", defaultValue: 0, min: 0, max: 9999, step: 1 },
        { name: "question", label: "Question", required: true, maxLength: 300, fullSpan: true },
        { name: "answer", label: "Answer", type: "textarea", required: true, maxLength: 2500 },
        { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
      ],
    },
  ];

  return (
    <div className="page-container">
      <p className="eyebrow">CONTENT MANAGEMENT SYSTEM</p>
      <h1>Sectors, Certifications &amp; FAQs</h1>
      <p>Manage industry sectors, quality certifications, and customer support FAQs.</p>
      <CmsSubnav activeHref="/admin/cms/pages" />
      <CmsCrudManager tabs={tabs} canManage={canManage} />
    </div>
  );
}
