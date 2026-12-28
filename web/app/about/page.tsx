import Image from "next/image";
import { DynamicPageSections } from "@/components/dynamic-page-sections";
import { Icon, type IconName } from "@/components/icon";
import { PageBanner } from "@/components/page-banner";
import { fetchPublicCms } from "@/lib/cms";
import { buildPageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  const cms = await fetchPublicCms();
  return buildPageMetadata(
    cms,
    "about",
    "About Us",
    "Learn about Bostaurus Lab, our laboratory workflow, mission, and vision.",
    "/about",
  );
}

export default async function AboutPage() {
  const cms = await fetchPublicCms();
  const { settings, sections } = cms;
  const stats = sections.filter((s) => s.kind === "STAT");

  return (
    <main>
      <PageBanner
        title="About Us"
        subtitle="Committed to accurate testing and long-term agricultural success."
        image={settings.heroImageUrl || "/images/figma/home-hero.png"}
        active="About Us"
      />
      <section className="content-section shell">
        <div className="about-story">
          <div>
            <h2>{settings.aboutStoryTitle}</h2>
            <p>{settings.aboutStoryBody}</p>
            <div className="mission-grid">
              <article>
                <span className="round-icon">
                  <Icon name="shield" size={24} />
                </span>
                <div>
                  <h3>{settings.aboutMissionTitle}</h3>
                  <p>{settings.aboutMissionBody}</p>
                </div>
              </article>
              <article>
                <span className="round-icon">
                  <Icon name="dna" size={24} />
                </span>
                <div>
                  <h3>{settings.aboutVisionTitle}</h3>
                  <p>{settings.aboutVisionBody}</p>
                </div>
              </article>
            </div>
          </div>
          <div className="about-story-image">
            <Image
              src={settings.aboutStoryImageUrl || "/images/figma/about-story.png"}
              alt="Bostaurus agricultural laboratory"
              fill
              sizes="(max-width: 760px) 100vw, 40vw"
            />
          </div>
        </div>
        {stats.length > 0 && (
          <div className="stats-strip" style={{ marginTop: 48 }}>
            {stats.map((st) => (
              <article key={st.id}>
                <strong>{st.title}</strong>
                <span>{st.subtitle}</span>
              </article>
            ))}
          </div>
        )}
      </section>
      <DynamicPageSections sections={cms.pageSections?.about} />
    </main>
  );
}
