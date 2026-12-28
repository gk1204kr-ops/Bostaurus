import type { Metadata } from "next";
import Link from "next/link";
import { Catalogue } from "@/components/catalogue";
import { PageBanner } from "@/components/page-banner";
import { fetchPublicCms } from "@/lib/cms";

export const metadata: Metadata = {
  title: "Testing Packages",
  description: "Explore bundled Bostaurus Lab agricultural diagnostic packages.",
};

export default async function PackagesPage() {
  const cms = await fetchPublicCms();

  return (
    <main>
      <PageBanner
        title="Testing Packages"
        subtitle="Value-bundled soil, water, feed, and crop diagnostics for farms and agribusinesses."
        image={cms.settings.servicesBannerImageUrl || "/images/figma/services-hero.png"}
        active="Packages"
      />
      <section className="content-section shell">
        <div style={{ marginBottom: 16 }}>
          <Link className="outline-button" href="/services">
            ← Browse All Individual Tests
          </Link>
        </div>
        <Catalogue
          categories={cms.catalogue.categories}
          tests={cms.catalogue.tests}
          packages={cms.catalogue.packages}
          platformUrl={cms.settings.platformUrl}
          initialView="packages"
        />
      </section>
    </main>
  );
}
