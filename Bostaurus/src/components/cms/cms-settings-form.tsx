"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { CmsSiteSettingsRecord } from "@/server/db/types";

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
  const [processImageUrl, setProcessImageUrl] = useState(settings.processImageUrl ?? "/images/figma/soil-hand.png");
  const [servicesBannerImageUrl, setServicesBannerImageUrl] = useState(settings.servicesBannerImageUrl ?? "/images/figma/services-hero.png");
  const [sectorsBannerImageUrl, setSectorsBannerImageUrl] = useState(settings.sectorsBannerImageUrl ?? "/images/figma/sectors-hero.png");
  const [certificationsBannerImageUrl, setCertificationsBannerImageUrl] = useState(settings.certificationsBannerImageUrl ?? "/images/figma/certifications-hero.png");
  const [blogBannerImageUrl, setBlogBannerImageUrl] = useState(settings.blogBannerImageUrl ?? "/images/figma/blog-hero.png");
  const [newsBannerImageUrl, setNewsBannerImageUrl] = useState(settings.newsBannerImageUrl ?? "/images/figma/news-hero.png");
  const [resourcesBannerImageUrl, setResourcesBannerImageUrl] = useState(settings.resourcesBannerImageUrl ?? "/images/figma/news-hero.png");
  const [contactBannerImageUrl, setContactBannerImageUrl] = useState(settings.contactBannerImageUrl ?? "/images/figma/contact-hero.png");
  const router = useRouter();

  async function uploadTo(setter: (url: string) => void, file: File | undefined) {
    if (!file) return;
    setError("");
    setMessage("Uploading image…");
    try {
      const form = new FormData();
      form.set("image", file);
      const res = await fetch("/api/v1/admin/cms/upload", { method: "POST", body: form });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error?.message ?? "Upload failed.");
      setter(body.data.imageUrl);
      setMessage("Image uploaded. Click Save settings to publish.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
      setMessage("");
    }
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canManage || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const fd = new FormData(e.currentTarget);
      const payload = {
        ...Object.fromEntries(fd.entries()),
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
      if (!res.ok) throw new Error(body.error?.message ?? "Failed to update settings.");
      setMessage("Site settings published to website and mobile CMS API.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update settings.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="overview-panel management-panel">
      <h2>Global Website &amp; App Brand Settings</h2>
      <form onSubmit={onSubmit}>
        <fieldset disabled={busy || !canManage} className="cms-form-grid">
          <label>
            Brand Name
            <input name="brandName" required defaultValue={settings.brandName} />
          </label>
          <label>
            Brand Tagline
            <input name="brandTagline" required defaultValue={settings.brandTagline} />
          </label>
          <label className="full-span">
            Footer Tagline
            <input name="footerTagline" required defaultValue={settings.footerTagline} />
          </label>
          <label>
            Support Phone
            <input name="phone" required defaultValue={settings.phone} />
          </label>
          <label>
            Support Email
            <input name="email" type="email" required defaultValue={settings.email} />
          </label>
          <label>
            Laboratory Address
            <input name="address" required defaultValue={settings.address} />
          </label>
          <label>
            Platform / Portal URL
            <input name="platformUrl" required defaultValue={settings.platformUrl} />
          </label>
          <label className="full-span">
            Copyright Text
            <input name="copyrightText" required defaultValue={settings.copyrightText} />
          </label>

          <div className="full-span">
            <label>
              Logo URL
              <input
                name="logoUrl"
                required
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
              />
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void uploadTo(setLogoUrl, e.currentTarget.files?.[0])}
            />
          </div>

          <h3 className="full-span">Homepage Hero</h3>
          <label>
            Hero Eyebrow
            <input name="heroEyebrow" required defaultValue={settings.heroEyebrow} />
          </label>
          <label>
            Hero CTA Label
            <input name="heroCtaLabel" required defaultValue={settings.heroCtaLabel} />
          </label>
          <label>
            Hero CTA Link
            <input name="heroCtaHref" required defaultValue={settings.heroCtaHref} />
          </label>
          <label className="full-span">
            Hero Title
            <input name="heroTitle" required defaultValue={settings.heroTitle} />
          </label>
          <label className="full-span">
            Hero Subtitle
            <textarea name="heroSubtitle" required rows={3} defaultValue={settings.heroSubtitle} />
          </label>
          <div className="full-span">
            <label>
              Hero Image URL
              <input
                name="heroImageUrl"
                required
                value={heroImageUrl}
                onChange={(e) => setHeroImageUrl(e.target.value)}
              />
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void uploadTo(setHeroImageUrl, e.currentTarget.files?.[0])}
            />
          </div>

          <h3 className="full-span">About Us Page</h3>
          <label>
            Story Heading
            <input name="aboutStoryTitle" required defaultValue={settings.aboutStoryTitle} />
          </label>
          <label>
            Mission Title
            <input name="aboutMissionTitle" required defaultValue={settings.aboutMissionTitle} />
          </label>
          <label>
            Vision Title
            <input name="aboutVisionTitle" required defaultValue={settings.aboutVisionTitle} />
          </label>
          <label className="full-span">
            Story Content
            <textarea name="aboutStoryBody" required rows={4} defaultValue={settings.aboutStoryBody} />
          </label>
          <label className="full-span">
            Mission Content
            <textarea
              name="aboutMissionBody"
              required
              rows={2}
              defaultValue={settings.aboutMissionBody}
            />
          </label>
          <label className="full-span">
            Vision Content
            <textarea
              name="aboutVisionBody"
              required
              rows={2}
              defaultValue={settings.aboutVisionBody}
            />
          </label>
          <div className="full-span">
            <label>
              About Image URL
              <input
                name="aboutStoryImageUrl"
                required
                value={aboutStoryImageUrl}
                onChange={(e) => setAboutStoryImageUrl(e.target.value)}
              />
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void uploadTo(setAboutStoryImageUrl, e.currentTarget.files?.[0])}
            />
          </div>

          <h3 className="full-span">Legal Pages</h3>
          <label>
            Privacy Policy Title
            <input name="privacyPolicyTitle" required defaultValue={settings.privacyPolicyTitle} />
          </label>
          <label>
            Terms Title
            <input name="termsTitle" required defaultValue={settings.termsTitle} />
          </label>
          <label className="full-span">
            Privacy Policy Content
            <textarea
              name="privacyPolicyBody"
              required
              rows={4}
              defaultValue={settings.privacyPolicyBody}
            />
          </label>
          <label className="full-span">
            Terms &amp; Conditions Content
            <textarea name="termsBody" required rows={4} defaultValue={settings.termsBody} />
          </label>

          <h3 className="full-span">Homepage Sections &amp; Page Banners</h3>
          <label>
            Home Services Title
            <input name="homeServicesTitle" defaultValue={settings.homeServicesTitle ?? "Our Testing Services"} />
          </label>
          <label>
            Home Services Subtitle
            <input name="homeServicesSubtitle" defaultValue={settings.homeServicesSubtitle ?? ""} />
          </label>
          <label>
            Home Process Title
            <input name="homeProcessTitle" defaultValue={settings.homeProcessTitle ?? "How It Works"} />
          </label>
          <label>
            Home Process Subtitle
            <input name="homeProcessSubtitle" defaultValue={settings.homeProcessSubtitle ?? ""} />
          </label>
          <div className="full-span">
            <label>
              How It Works Image URL
              <input value={processImageUrl} onChange={(e) => setProcessImageUrl(e.target.value)} />
            </label>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void uploadTo(setProcessImageUrl, e.currentTarget.files?.[0])} />
          </div>
          <label>
            Home Industries Title
            <input name="homeIndustriesTitle" defaultValue={settings.homeIndustriesTitle ?? "Industries We Serve"} />
          </label>
          <label>
            Home Industries Subtitle
            <input name="homeIndustriesSubtitle" defaultValue={settings.homeIndustriesSubtitle ?? ""} />
          </label>
          <label>
            Services Banner Title
            <input name="servicesBannerTitle" defaultValue={settings.servicesBannerTitle ?? "Our Testing Services"} />
          </label>
          <label>
            Services Banner Subtitle
            <input name="servicesBannerSubtitle" defaultValue={settings.servicesBannerSubtitle ?? ""} />
          </label>
          <div className="full-span">
            <label>
              Services Banner Image URL
              <input value={servicesBannerImageUrl} onChange={(e) => setServicesBannerImageUrl(e.target.value)} />
            </label>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void uploadTo(setServicesBannerImageUrl, e.currentTarget.files?.[0])} />
          </div>
          <label>
            Custom Test CTA Title
            <input name="customTestTitle" defaultValue={settings.customTestTitle ?? "Need a Custom Test?"} />
          </label>
          <label>
            Custom Test CTA Subtitle
            <input name="customTestSubtitle" defaultValue={settings.customTestSubtitle ?? ""} />
          </label>
          <label>
            Sectors Banner Title
            <input name="sectorsBannerTitle" defaultValue={settings.sectorsBannerTitle ?? "Sectors We Serve"} />
          </label>
          <label>
            Sectors Banner Subtitle
            <input name="sectorsBannerSubtitle" defaultValue={settings.sectorsBannerSubtitle ?? ""} />
          </label>
          <div className="full-span">
            <label>
              Sectors Banner Image URL
              <input value={sectorsBannerImageUrl} onChange={(e) => setSectorsBannerImageUrl(e.target.value)} />
            </label>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void uploadTo(setSectorsBannerImageUrl, e.currentTarget.files?.[0])} />
          </div>
          <label>
            Certifications Banner Title
            <input name="certificationsBannerTitle" defaultValue={settings.certificationsBannerTitle ?? "Certifications"} />
          </label>
          <label>
            Certifications Banner Subtitle
            <input name="certificationsBannerSubtitle" defaultValue={settings.certificationsBannerSubtitle ?? ""} />
          </label>
          <div className="full-span">
            <label>
              Certifications Banner Image URL
              <input value={certificationsBannerImageUrl} onChange={(e) => setCertificationsBannerImageUrl(e.target.value)} />
            </label>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void uploadTo(setCertificationsBannerImageUrl, e.currentTarget.files?.[0])} />
          </div>
          <label>
            Blog Banner Title
            <input name="blogBannerTitle" defaultValue={settings.blogBannerTitle ?? "Blog"} />
          </label>
          <label>
            Blog Banner Subtitle
            <input name="blogBannerSubtitle" defaultValue={settings.blogBannerSubtitle ?? ""} />
          </label>
          <div className="full-span">
            <label>
              Blog Banner Image URL
              <input value={blogBannerImageUrl} onChange={(e) => setBlogBannerImageUrl(e.target.value)} />
            </label>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void uploadTo(setBlogBannerImageUrl, e.currentTarget.files?.[0])} />
          </div>
          <label>
            News Banner Title
            <input name="newsBannerTitle" defaultValue={settings.newsBannerTitle ?? "News & Resources"} />
          </label>
          <label>
            News Banner Subtitle
            <input name="newsBannerSubtitle" defaultValue={settings.newsBannerSubtitle ?? ""} />
          </label>
          <div className="full-span">
            <label>
              News Banner Image URL
              <input value={newsBannerImageUrl} onChange={(e) => setNewsBannerImageUrl(e.target.value)} />
            </label>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void uploadTo(setNewsBannerImageUrl, e.currentTarget.files?.[0])} />
          </div>
          <label>
            Resources Banner Title
            <input name="resourcesBannerTitle" defaultValue={settings.resourcesBannerTitle ?? "Resources"} />
          </label>
          <label>
            Resources Banner Subtitle
            <input name="resourcesBannerSubtitle" defaultValue={settings.resourcesBannerSubtitle ?? ""} />
          </label>
          <div className="full-span">
            <label>
              Resources Banner Image URL
              <input value={resourcesBannerImageUrl} onChange={(e) => setResourcesBannerImageUrl(e.target.value)} />
            </label>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void uploadTo(setResourcesBannerImageUrl, e.currentTarget.files?.[0])} />
          </div>
          <label>
            Contact Banner Title
            <input name="contactBannerTitle" defaultValue={settings.contactBannerTitle ?? "Contact Us"} />
          </label>
          <label>
            Contact Banner Subtitle
            <input name="contactBannerSubtitle" defaultValue={settings.contactBannerSubtitle ?? ""} />
          </label>
          <div className="full-span">
            <label>
              Contact Banner Image URL
              <input value={contactBannerImageUrl} onChange={(e) => setContactBannerImageUrl(e.target.value)} />
            </label>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void uploadTo(setContactBannerImageUrl, e.currentTarget.files?.[0])} />
          </div>
          <label>
            Contact Intro Heading
            <input name="contactIntroTitle" defaultValue={settings.contactIntroTitle ?? "How can we help?"} />
          </label>
          <label>
            Contact Intro Description
            <input name="contactIntroBody" defaultValue={settings.contactIntroBody ?? ""} />
          </label>

          {canManage && (
            <div className="actions full-span">
              <button type="submit" className="btn-primary">
                {busy ? "Publishing…" : "Save settings"}
              </button>
            </div>
          )}
        </fieldset>
      </form>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
