import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { listCmsItems } from "@/server/modules/cms/service";
import { CmsCrudManager, type CmsTabConfig } from "@/components/cms/cms-crud-manager";
import { CmsSubnav } from "@/components/cms/cms-subnav";

export default async function CmsEditorialPage() {
  const actor = await requirePageAccess("CMS:VIEW");
  const db = getPrisma();
  const canManage = actor.permissions.includes("CMS:MANAGE");
  const [blogs, news, resources] = await Promise.all([
    listCmsItems(db, actor.id, "blogs", { page: 1, pageSize: 100 }),
    listCmsItems(db, actor.id, "news", { page: 1, pageSize: 100 }),
    listCmsItems(db, actor.id, "resources", { page: 1, pageSize: 100 }),
  ]);

  const tabs: CmsTabConfig[] = [
    {
      kind: "blogs",
      label: "Blog Posts",
      items: blogs.items,
      columns: [
        { key: "coverImageUrl", label: "Cover" },
        { key: "title", label: "Title" },
        { key: "category", label: "Category" },
        { key: "publishedDate", label: "Published" },
        { key: "featuredOnHome", label: "Featured" },
      ],
      fields: [
        { name: "title", label: "Title", required: true, maxLength: 200 },
        { name: "slug", label: "URL Slug (lowercase-hyphen)", required: true, maxLength: 160, placeholder: "soil-health-guide" },
        { name: "category", label: "Category", required: true, maxLength: 60, placeholder: "Feed / Soil / Water / Plant" },
        { name: "authorName", label: "Author", required: true, maxLength: 100, defaultValue: "Bostaurus Scientific Team" },
        { name: "publishedDate", label: "Published Date", required: true, maxLength: 40, placeholder: "12 Jun 2025" },
        { name: "readTime", label: "Read Time", required: true, maxLength: 40, defaultValue: "5 min read" },
        { name: "displayOrder", label: "Display Order", type: "number", defaultValue: 0, min: 0, max: 9999, step: 1 },
        { name: "summary", label: "Summary", type: "textarea", required: true, maxLength: 400 },
        { name: "content", label: "Full Article Body", type: "textarea", required: true, maxLength: 16000 },
        { name: "coverImageUrl", label: "Cover Image", type: "image", maxLength: 500 },
        { name: "featuredOnHome", label: "Feature on Homepage", type: "checkbox", defaultValue: false },
        { name: "isPublished", label: "Published", type: "checkbox", defaultValue: true },
      ],
    },
    {
      kind: "news",
      label: "News Articles",
      items: news.items,
      columns: [
        { key: "coverImageUrl", label: "Cover" },
        { key: "title", label: "Headline" },
        { key: "publishedDate", label: "Published" },
        { key: "readTime", label: "Read Time" },
      ],
      fields: [
        { name: "title", label: "Headline", required: true, maxLength: 200 },
        { name: "slug", label: "URL Slug (lowercase-hyphen)", required: true, maxLength: 160 },
        { name: "publishedDate", label: "Published Date", required: true, maxLength: 40, placeholder: "28 March 2025" },
        { name: "readTime", label: "Read Time", required: true, maxLength: 40, defaultValue: "4 min read" },
        { name: "displayOrder", label: "Display Order", type: "number", defaultValue: 0, min: 0, max: 9999, step: 1 },
        { name: "summary", label: "Summary", type: "textarea", required: true, maxLength: 400 },
        { name: "content", label: "Full News Body", type: "textarea", required: true, maxLength: 16000 },
        { name: "coverImageUrl", label: "Cover Image", type: "image", maxLength: 500 },
        { name: "isPublished", label: "Published", type: "checkbox", defaultValue: true },
      ],
    },
    {
      kind: "resources",
      label: "Downloadable Resources",
      items: resources.items,
      columns: [
        { key: "title", label: "Resource Title" },
        { key: "category", label: "Tab Category" },
        { key: "fileType", label: "Format" },
        { key: "fileSize", label: "Size" },
      ],
      fields: [
        { name: "title", label: "Title", required: true, maxLength: 160 },
        { name: "category", label: "Category", required: true, maxLength: 60, defaultValue: "Resources" },
        { name: "fileType", label: "File Type", required: true, maxLength: 20, defaultValue: "PDF" },
        { name: "fileSize", label: "File Size", required: true, maxLength: 30, defaultValue: "1.0 MB" },
        { name: "downloadUrl", label: "Download / Request URL", maxLength: 500, placeholder: "https://... or /contact" },
        { name: "displayOrder", label: "Display Order", type: "number", defaultValue: 0, min: 0, max: 9999, step: 1 },
        { name: "description", label: "Description", type: "textarea", required: true, maxLength: 600 },
        { name: "isFeatured", label: "Featured", type: "checkbox", defaultValue: true },
        { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
      ],
    },
  ];

  return (
    <div className="page-container">
      <p className="eyebrow">CONTENT MANAGEMENT SYSTEM</p>
      <h1>Blog, News &amp; Resources</h1>
      <p>Publish scientific articles, lab announcements, and downloadable sampling guides.</p>
      <CmsSubnav activeHref="/admin/cms/editorial" />
      <CmsCrudManager tabs={tabs} canManage={canManage} />
    </div>
  );
}
