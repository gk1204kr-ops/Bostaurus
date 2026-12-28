import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { getSiteSettings } from "@/server/modules/cms/service";
import { CmsSettingsForm } from "@/components/cms/cms-settings-form";
import { CmsSubnav } from "@/components/cms/cms-subnav";

export default async function CmsSettingsPage() {
  const actor = await requirePageAccess("CMS:VIEW");
  const settings = await getSiteSettings(getPrisma());
  const canManage = actor.permissions.includes("CMS:MANAGE");

  return (
    <div className="page-container">
      <p className="eyebrow">CONTENT MANAGEMENT SYSTEM</p>
      <div className="page-title">
        <div>
          <h1>Site, Hero &amp; Page Banners</h1>
          <p>
            Manage brand identity, hero content, page header banners, About Us story, contact
            details, and legal pages for both the public website and mobile app.
          </p>
        </div>
      </div>
      <CmsSubnav activeHref="/admin/cms" />
      <CmsSettingsForm settings={settings} canManage={canManage} />
    </div>
  );
}
