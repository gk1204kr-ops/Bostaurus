import Link from "next/link";
import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { getSiteSettings } from "@/server/modules/cms/service";
import { CmsSettingsForm } from "@/components/cms/cms-settings-form";

export default async function CmsSettingsPage() {
  const actor = await requirePageAccess("CMS:VIEW");
  const settings = await getSiteSettings(getPrisma());
  const canManage = actor.permissions.includes("CMS:MANAGE");

  return (
    <div className="page-container">
      <p className="eyebrow">CONTENT MANAGEMENT SYSTEM</p>
      <div className="page-title">
        <div>
          <h1>Site &amp; Hero Settings</h1>
          <p>
            Manage brand identity, hero content, About Us story, contact details, and legal pages
            for both the public website and mobile app.
          </p>
        </div>
        <div className="actions">
          <Link className="btn-link" href="/admin/cms/content">
            Banners &amp; Sections
          </Link>
          <Link className="btn-link" href="/admin/cms/editorial">
            Blog &amp; News
          </Link>
          <Link className="btn-link" href="/admin/cms/pages">
            Sectors &amp; FAQs
          </Link>
          <Link className="btn-link" href="/admin/cms/enquiries">
            Enquiries
          </Link>
        </div>
      </div>
      <CmsSettingsForm settings={settings} canManage={canManage} />
    </div>
  );
}
