import type { Metadata } from "next";
import { PageBanner } from "@/components/page-banner";
import { fetchPublicCms } from "@/lib/cms";

export const metadata: Metadata = {
  title: "FAQs",
  description: "Frequently asked questions about booking tests, sample collection, and reports.",
};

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
    </main>
  );
}
