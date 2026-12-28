import type { Metadata } from "next";
import { PageBanner } from "@/components/page-banner";
import { fetchPublicCms } from "@/lib/cms";

export const metadata: Metadata = {
  title: "Privacy Policy",
};

export default async function PrivacyPage() {
  const { settings } = await fetchPublicCms();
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
    </main>
  );
}
