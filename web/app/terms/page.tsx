import { DynamicPageSections } from "@/components/dynamic-page-sections";
import { PageBanner } from "@/components/page-banner";
import { fetchPublicCms } from "@/lib/cms";
import { buildPageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  const cms = await fetchPublicCms();
  return buildPageMetadata(
    cms,
    "terms",
    "Terms & Conditions",
    "Service terms governing bookings, sample logistics, and laboratory reporting.",
    "/terms",
  );
}

export default async function TermsPage() {
  const cms = await fetchPublicCms();
  const { settings } = cms;
  return (
    <main>
      <PageBanner
        title={settings.termsTitle}
        subtitle="Service terms governing bookings, sample logistics, and laboratory reporting."
        image="/images/figma/certifications-hero.png"
        active="Terms & Conditions"
      />
      <section className="content-section shell article-detail">
        <div className="article-body">
          {settings.termsBody.split(/\n+/).map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>
      </section>
      <DynamicPageSections sections={cms.pageSections?.terms} />
    </main>
  );
}
