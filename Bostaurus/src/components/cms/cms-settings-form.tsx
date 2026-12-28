"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { CmsSiteSettingsRecord } from "@/server/db/types";
import {
  extractApiErrorMessage,
  isValidHrefOrPath,
  isValidPhoneInput,
} from "@/lib/form-validation";
import { CmsImageField, CMS_IMAGE_SPECS } from "./cms-image-field";

export function CmsSettingsForm({
  settings,
  canManage,
}: {
  settings: CmsSiteSettingsRecord;
  canManage: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [heroImageUrl, setHeroImageUrl] = useState(settings.heroImageUrl);
  const [aboutStoryImageUrl, setAboutStoryImageUrl] = useState(settings.aboutStoryImageUrl);
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl);
  const [processImageUrl, setProcessImageUrl] = useState(
    settings.processImageUrl ?? "/images/figma/soil-hand.png",
  );
  const [servicesBannerImageUrl, setServicesBannerImageUrl] = useState(
    settings.servicesBannerImageUrl ?? "/images/figma/services-hero.png",
  );
  const [sectorsBannerImageUrl, setSectorsBannerImageUrl] = useState(
    settings.sectorsBannerImageUrl ?? "/images/figma/sectors-hero.png",
  );
  const [certificationsBannerImageUrl, setCertificationsBannerImageUrl] = useState(
    settings.certificationsBannerImageUrl ?? "/images/figma/certifications-hero.png",
  );
  const [blogBannerImageUrl, setBlogBannerImageUrl] = useState(
    settings.blogBannerImageUrl ?? "/images/figma/blog-hero.png",
  );
  const [newsBannerImageUrl, setNewsBannerImageUrl] = useState(
    settings.newsBannerImageUrl ?? "/images/figma/news-hero.png",
  );
  const [resourcesBannerImageUrl, setResourcesBannerImageUrl] = useState(
    settings.resourcesBannerImageUrl ?? "/images/figma/news-hero.png",
  );
  const [contactBannerImageUrl, setContactBannerImageUrl] = useState(
    settings.contactBannerImageUrl ?? "/images/figma/contact-hero.png",
  );
  const router = useRouter();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canManage || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const fd = new FormData(e.currentTarget);
      const rawEntries = Object.fromEntries(fd.entries());
      const phone = String(rawEntries.phone ?? "").trim();
      const platformUrl = String(rawEntries.platformUrl ?? "").trim();
      const heroCtaHref = String(rawEntries.heroCtaHref ?? "").trim();
      if (!isValidPhoneInput(phone)) {
        throw new Error("Support Phone must contain a valid 7-15 digit phone number.");
      }
      if (!isValidHrefOrPath(platformUrl)) {
        throw new Error("Portal URL must be a valid https:// URL or /path.");
      }
      if (!isValidHrefOrPath(heroCtaHref)) {
        throw new Error("Hero Button Link must be a valid https:// URL or /path.");
      }
      const payload = {
        ...rawEntries,
        heroImageUrl,
        aboutStoryImageUrl,
        logoUrl,
        processImageUrl,
        servicesBannerImageUrl,
        sectorsBannerImageUrl,
        certificationsBannerImageUrl,
        blogBannerImageUrl,
        newsBannerImageUrl,
        resourcesBannerImageUrl,
        contactBannerImageUrl,
      };
      const res = await fetch("/api/v1/admin/cms/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(extractApiErrorMessage(body, "Failed to update settings."));
      setMessage("✓ Changes saved and published to your live website and Android app.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update settings.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="overview-panel management-panel">
      <h2>Global Website &amp; Mobile App Content Settings</h2>
      <p>
        Edit any headline, contact info, page banner, or policy below. When you click{" "}
        <strong>Save &amp; Publish Settings</strong>, updates appear on the public website and
        mobile app immediately.
      </p>
      <form onSubmit={onSubmit}>
        <fieldset disabled={busy || !canManage} className="cms-form-grid">
          <div className="cms-section-group">
            <h3>Brand Identity &amp; Support Details</h3>
            <p className="cms-section-desc">
              Displayed in the website header, footer, and customer support pages.
            </p>
          </div>
          <label>
            Brand Name
            <input name="brandName" required maxLength={80} defaultValue={settings.brandName} />
          </label>
          <label>
            Brand Tagline
            <input name="brandTagline" required maxLength={160} defaultValue={settings.brandTagline} />
          </label>
          <label>
            Support Phone
            <input
              name="phone"
              type="tel"
              required
              maxLength={40}
              pattern="^\+?[0-9][0-9\s\-().]{6,23}$"
              title="Enter a valid phone number (7-15 digits)."
              defaultValue={settings.phone}
            />
          </label>
          <label>
            Support Email
            <input name="email" type="email" required maxLength={254} defaultValue={settings.email} />
          </label>
          <label>
            Laboratory Address
            <input name="address" required maxLength={240} defaultValue={settings.address} />
          </label>
          <label>
            Portal URL
            <input name="platformUrl" required maxLength={300} defaultValue={settings.platformUrl} />
          </label>
          <label className="full-span">
            Footer Tagline
            <input name="footerTagline" required maxLength={200} defaultValue={settings.footerTagline} />
          </label>
          <label className="full-span">
            Copyright Line
            <input name="copyrightText" required maxLength={160} defaultValue={settings.copyrightText} />
          </label>
          <CmsImageField
            label="Website Logo Image URL"
            name="logoUrl"
            value={logoUrl}
            onChange={setLogoUrl}
            spec={CMS_IMAGE_SPECS.logo}
            required
            disabled={busy || !canManage}
          />

          <div className="cms-section-group">
            <h3>Homepage Hero Banner</h3>
            <p className="cms-section-desc">
              The main welcome section visitors see first when opening your website.
            </p>
          </div>
          <label>
            Hero Eyebrow Tag
            <input name="heroEyebrow" required maxLength={100} defaultValue={settings.heroEyebrow} />
          </label>
          <label>
            Hero Button Text
            <input name="heroCtaLabel" required maxLength={60} defaultValue={settings.heroCtaLabel} />
          </label>
          <label>
            Hero Button Link
            <input name="heroCtaHref" required maxLength={240} defaultValue={settings.heroCtaHref} />
          </label>
          <label className="full-span">
            Hero Main Headline
            <input name="heroTitle" required maxLength={200} defaultValue={settings.heroTitle} />
          </label>
          <label className="full-span">
            Hero Subtitle
            <textarea name="heroSubtitle" required maxLength={500} rows={3} defaultValue={settings.heroSubtitle} />
          </label>
          <CmsImageField
            label="Homepage Hero Image URL"
            name="heroImageUrl"
            value={heroImageUrl}
            onChange={setHeroImageUrl}
            spec={CMS_IMAGE_SPECS.hero}
            required
            disabled={busy || !canManage}
          />

          <div className="cms-section-group">
            <h3>Homepage Sections &amp; Process Photo</h3>
            <p className="cms-section-desc">
              Headings for Services, How It Works, and Industries sections on the homepage.
            </p>
          </div>
          <label>
            Home Services Heading
            <input
              name="homeServicesTitle"
              defaultValue={settings.homeServicesTitle ?? "Our Testing Services"}
            />
          </label>
          <label>
            Home Services Subtitle
            <input
              name="homeServicesSubtitle"
              defaultValue={settings.homeServicesSubtitle ?? ""}
            />
          </label>
          <label>
            How It Works Heading
            <input name="homeProcessTitle" defaultValue={settings.homeProcessTitle ?? "How It Works"} />
          </label>
          <label>
            How It Works Subtitle
            <input name="homeProcessSubtitle" defaultValue={settings.homeProcessSubtitle ?? ""} />
          </label>
          <label>
            Industries Section Heading
            <input
              name="homeIndustriesTitle"
              defaultValue={settings.homeIndustriesTitle ?? "Industries We Serve"}
            />
          </label>
          <label>
            Industries Section Subtitle
            <input
              name="homeIndustriesSubtitle"
              defaultValue={settings.homeIndustriesSubtitle ?? ""}
            />
          </label>
          <CmsImageField
            label="How It Works Side Photo URL"
            value={processImageUrl}
            onChange={setProcessImageUrl}
            spec={CMS_IMAGE_SPECS.card}
            disabled={busy || !canManage}
          />

          <div className="cms-section-group">
            <h3>Website Page Header Banners</h3>
            <p className="cms-section-desc">
              Customize the top banner image, heading, and subtitle on each public website page.
            </p>
          </div>
          <label>
            Services Banner Heading
            <input
              name="servicesBannerTitle"
              defaultValue={settings.servicesBannerTitle ?? "Our Testing Services"}
            />
          </label>
          <label>
            Services Banner Subtitle
            <input
              name="servicesBannerSubtitle"
              defaultValue={settings.servicesBannerSubtitle ?? ""}
            />
          </label>
          <CmsImageField
            label="Services Page Banner Image URL"
            value={servicesBannerImageUrl}
            onChange={setServicesBannerImageUrl}
            spec={CMS_IMAGE_SPECS.pageBanner}
            disabled={busy || !canManage}
          />
          <label>
            Custom Test CTA Heading
            <input
              name="customTestTitle"
              defaultValue={settings.customTestTitle ?? "Need a Custom Test?"}
            />
          </label>
          <label>
            Custom Test CTA Subtitle
            <input name="customTestSubtitle" defaultValue={settings.customTestSubtitle ?? ""} />
          </label>

          <label>
            Sectors Banner Heading
            <input
              name="sectorsBannerTitle"
              defaultValue={settings.sectorsBannerTitle ?? "Sectors We Serve"}
            />
          </label>
          <label>
            Sectors Banner Subtitle
            <input
              name="sectorsBannerSubtitle"
              defaultValue={settings.sectorsBannerSubtitle ?? ""}
            />
          </label>
          <CmsImageField
            label="Sectors Page Banner Image URL"
            value={sectorsBannerImageUrl}
            onChange={setSectorsBannerImageUrl}
            spec={CMS_IMAGE_SPECS.pageBanner}
            disabled={busy || !canManage}
          />

          <label>
            Certifications Banner Heading
            <input
              name="certificationsBannerTitle"
              defaultValue={settings.certificationsBannerTitle ?? "Certifications"}
            />
          </label>
          <label>
            Certifications Banner Subtitle
            <input
              name="certificationsBannerSubtitle"
              defaultValue={settings.certificationsBannerSubtitle ?? ""}
            />
          </label>
          <CmsImageField
            label="Certifications Page Banner Image URL"
            value={certificationsBannerImageUrl}
            onChange={setCertificationsBannerImageUrl}
            spec={CMS_IMAGE_SPECS.pageBanner}
            disabled={busy || !canManage}
          />

          <label>
            Blog Banner Heading
            <input name="blogBannerTitle" defaultValue={settings.blogBannerTitle ?? "Blog"} />
          </label>
          <label>
            Blog Banner Subtitle
            <input name="blogBannerSubtitle" defaultValue={settings.blogBannerSubtitle ?? ""} />
          </label>
          <CmsImageField
            label="Blog Page Banner Image URL"
            value={blogBannerImageUrl}
            onChange={setBlogBannerImageUrl}
            spec={CMS_IMAGE_SPECS.pageBanner}
            disabled={busy || !canManage}
          />

          <label>
            News Banner Heading
            <input
              name="newsBannerTitle"
              defaultValue={settings.newsBannerTitle ?? "News & Resources"}
            />
          </label>
          <label>
            News Banner Subtitle
            <input name="newsBannerSubtitle" defaultValue={settings.newsBannerSubtitle ?? ""} />
          </label>
          <CmsImageField
            label="News Page Banner Image URL"
            value={newsBannerImageUrl}
            onChange={setNewsBannerImageUrl}
            spec={CMS_IMAGE_SPECS.pageBanner}
            disabled={busy || !canManage}
          />

          <label>
            Resources Banner Heading
            <input
              name="resourcesBannerTitle"
              defaultValue={settings.resourcesBannerTitle ?? "Resources"}
            />
          </label>
          <label>
            Resources Banner Subtitle
            <input
              name="resourcesBannerSubtitle"
              defaultValue={settings.resourcesBannerSubtitle ?? ""}
            />
          </label>
          <CmsImageField
            label="Resources Page Banner Image URL"
            value={resourcesBannerImageUrl}
            onChange={setResourcesBannerImageUrl}
            spec={CMS_IMAGE_SPECS.pageBanner}
            disabled={busy || !canManage}
          />

          <label>
            Contact Banner Heading
            <input
              name="contactBannerTitle"
              defaultValue={settings.contactBannerTitle ?? "Contact Us"}
            />
          </label>
          <label>
            Contact Banner Subtitle
            <input
              name="contactBannerSubtitle"
              defaultValue={settings.contactBannerSubtitle ?? ""}
            />
          </label>
          <label>
            Contact Intro Heading
            <input
              name="contactIntroTitle"
              defaultValue={settings.contactIntroTitle ?? "How can we help?"}
            />
          </label>
          <label>
            Contact Intro Description
            <input name="contactIntroBody" defaultValue={settings.contactIntroBody ?? ""} />
          </label>
          <CmsImageField
            label="Contact Page Banner Image URL"
            value={contactBannerImageUrl}
            onChange={setContactBannerImageUrl}
            spec={CMS_IMAGE_SPECS.pageBanner}
            disabled={busy || !canManage}
          />

          <div className="cms-section-group">
            <h3>About Us &amp; Legal Pages</h3>
            <p className="cms-section-desc">
              Manage your company story, mission, vision, Privacy Policy, and Terms &amp; Conditions.
            </p>
          </div>
          <label>
            About Story Heading
            <input name="aboutStoryTitle" required maxLength={120} defaultValue={settings.aboutStoryTitle} />
          </label>
          <label>
            Mission Heading
            <input name="aboutMissionTitle" required maxLength={120} defaultValue={settings.aboutMissionTitle} />
          </label>
          <label>
            Vision Heading
            <input name="aboutVisionTitle" required maxLength={120} defaultValue={settings.aboutVisionTitle} />
          </label>
          <label className="full-span">
            About Story Content
            <textarea name="aboutStoryBody" required maxLength={4000} rows={4} defaultValue={settings.aboutStoryBody} />
          </label>
          <label className="full-span">
            Mission Content
            <textarea
              name="aboutMissionBody"
              required
              maxLength={1000}
              rows={2}
              defaultValue={settings.aboutMissionBody}
            />
          </label>
          <label className="full-span">
            Vision Content
            <textarea
              name="aboutVisionBody"
              required
              maxLength={1000}
              rows={2}
              defaultValue={settings.aboutVisionBody}
            />
          </label>
          <CmsImageField
            label="About Us Laboratory Photo URL"
            name="aboutStoryImageUrl"
            value={aboutStoryImageUrl}
            onChange={setAboutStoryImageUrl}
            spec={CMS_IMAGE_SPECS.card}
            required
            disabled={busy || !canManage}
          />

          <label>
            Privacy Policy Title
            <input name="privacyPolicyTitle" required maxLength={120} defaultValue={settings.privacyPolicyTitle} />
          </label>
          <label>
            Terms Title
            <input name="termsTitle" required maxLength={120} defaultValue={settings.termsTitle} />
          </label>
          <label className="full-span">
            Privacy Policy Content
            <textarea
              name="privacyPolicyBody"
              required
              maxLength={6000}
              rows={4}
              defaultValue={settings.privacyPolicyBody}
            />
          </label>
          <label className="full-span">
            Terms &amp; Conditions Content
            <textarea name="termsBody" required maxLength={6000} rows={4} defaultValue={settings.termsBody} />
          </label>

          {canManage && (
            <div className="cms-publish-bar full-span">
              <span>All edits update both the public website and mobile app immediately.</span>
              <button type="submit" className="btn-primary">
                {busy ? "Publishing…" : "Save & Publish Settings"}
              </button>
            </div>
          )}
        </fieldset>
      </form>
      {error && <p className="cms-inline-error" role="alert">{error}</p>}
      {message && <p className="cms-inline-success" role="status">{message}</p>}
    </section>
  );
}
