import { CertificationsTabs } from "@/components/certifications-tabs";
import { DynamicPageSections } from "@/components/dynamic-page-sections";
import { PageBanner } from "@/components/page-banner";
import { fetchPublicCms } from "@/lib/cms";
import { buildPageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  const cms = await fetchPublicCms();
  return buildPageMetadata(
    cms,
    "certifications",
    "Certifications",
    "Quality management, testing standards, and verified reporting at Bostaurus Lab.",
    "/certifications",
  );
}

export default async function CertificationsPage() {
  const cms = await fetchPublicCms();

  return (
    <main>
      <PageBanner
        title={cms.settings.certificationsBannerTitle || "Certifications"}
        subtitle={cms.settings.certificationsBannerSubtitle || "For a Healthier Tomorrow."}
        image={cms.settings.certificationsBannerImageUrl || "/images/figma/certifications-hero.png"}
        active="Certifications"
      />
      <section className="content-section shell">
        <CertificationsTabs items={cms.certifications} />
      </section>
      <DynamicPageSections sections={cms.pageSections?.certifications} />
    </main>
  );
}
