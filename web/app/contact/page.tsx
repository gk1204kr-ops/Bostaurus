import { DynamicPageSections } from "@/components/dynamic-page-sections";
import { EnquiryForm } from "@/components/enquiry-form";
import { Icon } from "@/components/icon";
import { PageBanner } from "@/components/page-banner";
import { fetchPublicCms } from "@/lib/cms";
import { buildPageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  const cms = await fetchPublicCms();
  return buildPageMetadata(
    cms,
    "contact",
    "Contact Us",
    "Reach the Bostaurus Lab coordination team for bookings, logistics, and custom testing.",
    "/contact",
  );
}

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [cms, params] = await Promise.all([fetchPublicCms(), searchParams]);
  const { settings } = cms;
  const defaultSubject =
    typeof params.subject === "string" ? params.subject.trim().slice(0, 160) : "";
  const telHref = `tel:${settings.phone.replace(/[^+\d]/g, "")}`;

  return (
    <main>
      <PageBanner
        title={cms.settings.contactBannerTitle || "Contact Us"}
        subtitle={
          cms.settings.contactBannerSubtitle ||
          "Talk to our team about testing, sample logistics and digital reports."
        }
        image={cms.settings.contactBannerImageUrl || "/images/figma/contact-hero.png"}
        active="Contact Us"
      />
      <section className="content-section shell">
        <div className="contact-layout">
          <div>
            <h2>{settings.contactIntroTitle || "How can we help?"}</h2>
            <p>
              {settings.contactIntroBody ||
                "Tell us what you need tested and our team will help you identify the next step."}
            </p>
            <article>
              <span className="round-icon">
                <Icon name="phone" />
              </span>
              <span>
                <strong>Call us</strong>
                <a href={telHref}>{settings.phone}</a>
              </span>
            </article>
            <article>
              <span className="round-icon">
                <Icon name="document" />
              </span>
              <span>
                <strong>Email</strong>
                <a href={`mailto:${settings.email}`}>{settings.email}</a>
              </span>
            </article>
            <article>
              <span className="round-icon">
                <Icon name="location" />
              </span>
              <span>
                <strong>Laboratory</strong>
                <small>{settings.address}</small>
              </span>
            </article>
          </div>
          <EnquiryForm platformUrl={settings.platformUrl} defaultSubject={defaultSubject} />
        </div>
      </section>
      <DynamicPageSections sections={cms.pageSections?.contact} />
    </main>
  );
}
