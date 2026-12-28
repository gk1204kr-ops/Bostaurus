import type { Metadata } from "next";
import { PageBanner } from "@/components/page-banner";
import { fetchPublicCms } from "@/lib/cms";

export const metadata: Metadata = {
  title: "Terms & Conditions",
};

export default async function TermsPage() {
  const { settings } = await fetchPublicCms();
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
    </main>
  );
}
