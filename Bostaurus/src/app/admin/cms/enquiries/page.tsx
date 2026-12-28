import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { listEnquiries } from "@/server/modules/cms/service";
import { CmsEnquiriesManager } from "@/components/cms/cms-enquiries-manager";
import { CmsSubnav } from "@/components/cms/cms-subnav";

export default async function CmsEnquiriesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requirePageAccess("CMS:VIEW");
  const params = await searchParams;
  const raw = Object.fromEntries(
    Object.entries(params).filter(([, value]) => typeof value === "string"),
  ) as Record<string, string | undefined>;
  const result = await listEnquiries(getPrisma(), actor.id, {
    page: raw.page ?? "1",
    pageSize: raw.pageSize ?? "20",
    search: raw.search,
    status: raw.status,
  });
  const canManage = actor.permissions.includes("CMS:MANAGE");

  return (
    <div className="page-container">
      <p className="eyebrow">CONTENT MANAGEMENT SYSTEM</p>
      <h1>Website &amp; App Enquiries</h1>
      <p>Review custom test requests, resource enquiries, and contact submissions.</p>
      <CmsSubnav activeHref="/admin/cms/enquiries" />
      <CmsEnquiriesManager
        items={result.items}
        pagination={result.pagination}
        params={raw}
        canManage={canManage}
      />
    </div>
  );
}
