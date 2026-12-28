import { DynamicPageSections } from "@/components/dynamic-page-sections";
import { PageBanner } from "@/components/page-banner";
import { fetchPublicCms } from "@/lib/cms";
import { buildPageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  const cms = await fetchPublicCms();
  return buildPageMetadata(
    cms,
    "privacy",
    "Privacy Policy",
    "How Bostaurus Lab protects your customer, sample, and report data.",
    "/privacy",
  );
}

export default async function PrivacyPage() {
  const cms = await fetchPublicCms();
  const { settings } = cms;
  return (
    <main>
      <PageBanner
        title={settings.privacyPolicyTitle}
        subtitle="How Bostaurus Lab protects your customer, sample, and report data."
        image="/images/figma/certifications-hero.png"
        active="Privacy Policy"
      />
      <section className="content-section shell article-detail">
        <div className="article-body">
          {settings.privacyPolicyBody.split(/\n+/).map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>
      </section>
      <DynamicPageSections sections={cms.pageSections?.privacy} />
    </main>
  );
}
