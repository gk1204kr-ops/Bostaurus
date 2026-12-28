import { DynamicPageSections } from "@/components/dynamic-page-sections";
import { PageBanner } from "@/components/page-banner";
import { fetchPublicCms } from "@/lib/cms";
import { buildPageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  const cms = await fetchPublicCms();
  return buildPageMetadata(
    cms,
    "faq",
    "FAQs",
    "Frequently asked questions about booking tests, sample collection, and reports.",
    "/faq",
  );
}

export default async function FaqPage() {
  const cms = await fetchPublicCms();

  return (
    <main>
      <PageBanner
        title="Frequently Asked Questions"
        subtitle="Answers about bookings, doorstep pickup, turnaround times, and verified reports."
        image="/images/figma/news-hero.png"
        active="FAQs"
      />
      <section className="content-section shell faq-section">
        <div className="faq-list">
          {cms.faqs.map((faq) => (
            <details key={faq.id} className="faq-item">
              <summary>
                <span>{faq.question}</span>
                <small>{faq.category}</small>
              </summary>
              <p>{faq.answer}</p>
            </details>
          ))}
          {cms.faqs.length === 0 && <p>No FAQs published yet.</p>}
        </div>
      </section>
      <DynamicPageSections sections={cms.pageSections?.faq} />
    </main>
  );
}
