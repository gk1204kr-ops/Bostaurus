import type { Metadata } from "next";
import { CertificationsTabs } from "@/components/certifications-tabs";
import { PageBanner } from "@/components/page-banner";
import { fetchPublicCms } from "@/lib/cms";

export const metadata: Metadata = {
  title: "Certifications",
  description: "Quality management, testing standards, and verified reporting at Bostaurus Lab.",
};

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
    </main>
  );
}
