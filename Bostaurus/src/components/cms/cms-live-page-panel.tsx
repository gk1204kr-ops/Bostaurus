"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CmsImageField, CMS_IMAGE_SPECS } from "./cms-image-field";
import { StatusBadge } from "@/components/ui/status-badge";
import { Icon } from "@/components/ui/icon";
import { extractApiErrorMessage } from "@/lib/form-validation";

export type LiveCmsSettings = {
  brandName: string;
  brandTagline: string;
  footerTagline: string;
  logoUrl: string;
  phone: string;
  email: string;
  address: string;
  platformUrl: string;
  copyrightText: string;
  privacyPolicyTitle: string;
  privacyPolicyBody: string;
  termsTitle: string;
  termsBody: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroCtaLabel: string;
  heroCtaHref: string;
  aboutStoryTitle: string;
  aboutStoryBody: string;
  aboutStoryImageUrl: string;
  aboutMissionTitle: string;
  aboutMissionBody: string;
  aboutVisionTitle: string;
  aboutVisionBody: string;
  homeServicesTitle: string | null;
  homeServicesSubtitle: string | null;
  homeProcessTitle: string | null;
  homeProcessSubtitle: string | null;
  processImageUrl: string | null;
  homeIndustriesTitle: string | null;
  homeIndustriesSubtitle: string | null;
  servicesBannerTitle: string | null;
  servicesBannerSubtitle: string | null;
  servicesBannerImageUrl: string | null;
  customTestTitle: string | null;
  customTestSubtitle: string | null;
  sectorsBannerTitle: string | null;
  sectorsBannerSubtitle: string | null;
  sectorsBannerImageUrl: string | null;
  certificationsBannerTitle: string | null;
  certificationsBannerSubtitle: string | null;
  certificationsBannerImageUrl: string | null;
  blogBannerTitle: string | null;
  blogBannerSubtitle: string | null;
  blogBannerImageUrl: string | null;
  newsBannerTitle: string | null;
  newsBannerSubtitle: string | null;
  newsBannerImageUrl: string | null;
  resourcesBannerTitle: string | null;
  resourcesBannerSubtitle: string | null;
  resourcesBannerImageUrl: string | null;
  contactBannerTitle: string | null;
  contactBannerSubtitle: string | null;
  contactBannerImageUrl: string | null;
  contactIntroTitle: string | null;
  contactIntroBody: string | null;
};

export type LiveCmsItem = {
  id: string;
  [key: string]: unknown;
};

export type LiveCmsBundle = {
  settings: LiveCmsSettings;
  banners: LiveCmsItem[];
  sections: LiveCmsItem[];
  sectors: LiveCmsItem[];
  blogs: LiveCmsItem[];
  news: LiveCmsItem[];
  resources: LiveCmsItem[];
  certifications: LiveCmsItem[];
  faqs: LiveCmsItem[];
};

type ItemKind =
  | "banners"
  | "sections"
  | "sectors"
  | "blogs"
  | "news"
  | "resources"
  | "certifications"
  | "faqs";

type ItemFieldDef = {
  name: string;
  label: string;
  type?: "text" | "textarea" | "select" | "checkbox" | "number" | "image";
  options?: Array<{ value: string; label: string }>;
  required?: boolean;
  maxLength?: number;
  defaultValue?: string | number | boolean;
  placeholder?: string;
  fullSpan?: boolean;
};

const HOME_SECTION_KINDS = new Set(["BENEFIT", "PROCESS_STEP", "WHY_CHOOSE"]);

const KIND_SPECS: Record<
  ItemKind,
  { heading: string; addLabel: string; fields: ItemFieldDef[] }
> = {
  banners: {
    heading: "Homepage & App Promo Banners",
    addLabel: "+ Add Promo Banner",
    fields: [
      { name: "title", label: "Title", required: true, maxLength: 140 },
      { name: "badge", label: "Badge (optional)", maxLength: 40, placeholder: "MOST POPULAR" },
      {
        name: "targetSurface",
        label: "Surface",
        type: "select",
        options: [
          { value: "BOTH", label: "Web & Mobile App" },
          { value: "WEB", label: "Website Only" },
          { value: "MOBILE", label: "Mobile App Only" },
        ],
        defaultValue: "BOTH",
      },
      { name: "displayOrder", label: "Order", type: "number", defaultValue: 0 },
      { name: "subtitle", label: "Subtitle", type: "textarea", required: true, maxLength: 320, fullSpan: true },
      { name: "imageUrl", label: "Banner Image", type: "image", required: true, maxLength: 500 },
      { name: "ctaLabel", label: "CTA Label", maxLength: 60, placeholder: "Explore Packages" },
      { name: "ctaHref", label: "CTA Link", maxLength: 240, placeholder: "/packages" },
      { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
    ],
  },
  sections: {
    heading: "Page Feature Cards & Highlights",
    addLabel: "+ Add Block",
    fields: [
      {
        name: "kind",
        label: "Block Type",
        type: "select",
        options: [
          { value: "BENEFIT", label: "Home Benefit Card" },
          { value: "PROCESS_STEP", label: "How It Works Step" },
          { value: "WHY_CHOOSE", label: "Why Choose Bullet" },
          { value: "STAT", label: "About Stats Strip" },
          { value: "SERVICE_HIGHLIGHT", label: "Service Highlight" },
        ],
        defaultValue: "BENEFIT",
      },
      { name: "title", label: "Title", required: true, maxLength: 140 },
      { name: "subtitle", label: "Subtitle", maxLength: 240 },
      { name: "icon", label: "Icon Key", maxLength: 40, placeholder: "check / microscope / shield" },
      { name: "displayOrder", label: "Order", type: "number", defaultValue: 0 },
      { name: "description", label: "Description", type: "textarea", maxLength: 600, fullSpan: true },
      { name: "imageUrl", label: "Optional Image", type: "image", maxLength: 500 },
      { name: "ctaLabel", label: "CTA Label", maxLength: 60 },
      { name: "ctaHref", label: "CTA Link", maxLength: 240 },
      { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
    ],
  },
  sectors: {
    heading: "Live Sectors Listed on Website",
    addLabel: "+ Add Sector",
    fields: [
      { name: "title", label: "Sector Name", required: true, maxLength: 120 },
      { name: "slug", label: "URL Slug (lowercase-hyphen)", required: true, maxLength: 120 },
      { name: "subtitle", label: "Short Subtitle", maxLength: 200 },
      { name: "displayOrder", label: "Order", type: "number", defaultValue: 0 },
      { name: "description", label: "Description", type: "textarea", maxLength: 1000, fullSpan: true },
      { name: "imageUrl", label: "Sector Image", type: "image", maxLength: 500 },
      { name: "featuredOnHome", label: "Show on Homepage", type: "checkbox", defaultValue: true },
      { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
    ],
  },
  blogs: {
    heading: "Live Blog Articles",
    addLabel: "+ Add Blog Post",
    fields: [
      { name: "title", label: "Title", required: true, maxLength: 200 },
      { name: "slug", label: "URL Slug (lowercase-hyphen)", required: true, maxLength: 160 },
      { name: "category", label: "Category", required: true, maxLength: 60, defaultValue: "Soil" },
      { name: "authorName", label: "Author", required: true, maxLength: 100, defaultValue: "Bostaurus Scientific Team" },
      { name: "publishedDate", label: "Published Date", required: true, maxLength: 40, defaultValue: "15 Jun 2025" },
      { name: "readTime", label: "Read Time", required: true, maxLength: 40, defaultValue: "5 min read" },
      { name: "displayOrder", label: "Order", type: "number", defaultValue: 0 },
      { name: "summary", label: "Summary", type: "textarea", required: true, maxLength: 400, fullSpan: true },
      { name: "content", label: "Full Article Body", type: "textarea", required: true, maxLength: 16000, fullSpan: true },
      { name: "coverImageUrl", label: "Cover Image", type: "image", maxLength: 500 },
      { name: "featuredOnHome", label: "Feature on Homepage", type: "checkbox", defaultValue: false },
      { name: "isPublished", label: "Published", type: "checkbox", defaultValue: true },
    ],
  },
  news: {
    heading: "Live News & Lab Announcements",
    addLabel: "+ Add News Article",
    fields: [
      { name: "title", label: "Headline", required: true, maxLength: 200 },
      { name: "slug", label: "URL Slug (lowercase-hyphen)", required: true, maxLength: 160 },
      { name: "publishedDate", label: "Published Date", required: true, maxLength: 40, defaultValue: "28 March 2025" },
      { name: "readTime", label: "Read Time", required: true, maxLength: 40, defaultValue: "4 min read" },
      { name: "displayOrder", label: "Order", type: "number", defaultValue: 0 },
      { name: "summary", label: "Summary", type: "textarea", required: true, maxLength: 400, fullSpan: true },
      { name: "content", label: "Full Body", type: "textarea", required: true, maxLength: 16000, fullSpan: true },
      { name: "coverImageUrl", label: "Cover Image", type: "image", maxLength: 500 },
      { name: "isPublished", label: "Published", type: "checkbox", defaultValue: true },
    ],
  },
  resources: {
    heading: "Live Downloadable Resources",
    addLabel: "+ Add Resource",
    fields: [
      { name: "title", label: "Title", required: true, maxLength: 160 },
      { name: "category", label: "Category", required: true, maxLength: 60, defaultValue: "Resources" },
      { name: "fileType", label: "Format", required: true, maxLength: 20, defaultValue: "PDF" },
      { name: "fileSize", label: "File Size", required: true, maxLength: 30, defaultValue: "1.0 MB" },
      { name: "downloadUrl", label: "Download / Request Link", maxLength: 500, placeholder: "/contact or https://..." },
      { name: "displayOrder", label: "Order", type: "number", defaultValue: 0 },
      { name: "description", label: "Description", type: "textarea", required: true, maxLength: 600, fullSpan: true },
      { name: "isFeatured", label: "Featured", type: "checkbox", defaultValue: true },
      { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
    ],
  },
  certifications: {
    heading: "Live Certifications & Quality Standards",
    addLabel: "+ Add Certification",
    fields: [
      { name: "title", label: "Title", required: true, maxLength: 140 },
      {
        name: "tabGroup",
        label: "Tab Group",
        type: "select",
        options: [
          { value: "PLANS", label: "Plans" },
          { value: "RESOURCES", label: "Resources" },
          { value: "DOWNLOADS", label: "Downloads" },
        ],
        defaultValue: "PLANS",
      },
      { name: "badge", label: "Badge", maxLength: 60, placeholder: "ISO-ALIGNED QA" },
      { name: "documentUrl", label: "Document / Request URL", maxLength: 500 },
      { name: "displayOrder", label: "Order", type: "number", defaultValue: 0 },
      { name: "summary", label: "Summary", type: "textarea", required: true, maxLength: 400, fullSpan: true },
      { name: "details", label: "Detailed Notes", type: "textarea", maxLength: 2000, fullSpan: true },
      { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
    ],
  },
  faqs: {
    heading: "Live Frequently Asked Questions",
    addLabel: "+ Add FAQ",
    fields: [
      { name: "category", label: "Category", required: true, maxLength: 60, defaultValue: "General" },
      { name: "displayOrder", label: "Order", type: "number", defaultValue: 0 },
      { name: "question", label: "Question", required: true, maxLength: 300, fullSpan: true },
      { name: "answer", label: "Answer", type: "textarea", required: true, maxLength: 2500, fullSpan: true },
      { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
    ],
  },
};

export function getLivePageItemCount(pageKey: string, live: LiveCmsBundle): number {
  switch (pageKey) {
    case "home":
      return (
        1 +
        live.banners.length +
        live.sections.filter((s) => HOME_SECTION_KINDS.has(String(s.kind))).length
      );
    case "about":
      return 1 + live.sections.filter((s) => s.kind === "STAT").length;
    case "services":
      return 1 + live.sections.filter((s) => s.kind === "SERVICE_HIGHLIGHT").length;
    case "sectors":
      return 1 + live.sectors.length;
    case "certifications":
      return 1 + live.certifications.length;
    case "blog":
      return 1 + live.blogs.length;
    case "news":
      return 1 + live.news.length;
    case "resources":
      return 1 + live.resources.length;
    case "faq":
      return live.faqs.length;
    case "contact":
    case "privacy":
    case "terms":
      return 1;
    default:
      return 0;
  }
}

function toSlug(val: string) {
  return val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 140);
}

function getThumbUrl(item: LiveCmsItem): string | null {
  if (typeof item.imageUrl === "string" && item.imageUrl) return item.imageUrl;
  if (typeof item.coverImageUrl === "string" && item.coverImageUrl) return item.coverImageUrl;
  return null;
}

export function CmsLivePagePanel({
  pageKey,
  live,
  canManage,
}: {
  pageKey: string;
  live: LiveCmsBundle;
  canManage: boolean;
}) {
  const router = useRouter();
  const [settings, setSettings] = useState<LiveCmsSettings>(live.settings);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Live Item Editor Modal / Inline Form
  const [editingKind, setEditingKind] = useState<ItemKind | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemValues, setItemValues] = useState<Record<string, unknown>>({});
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  function setField<K extends keyof LiveCmsSettings>(key: K, val: LiveCmsSettings[K]) {
    setSettings((prev) => ({ ...prev, [key]: val }));
  }

  async function savePageSettings(patch: Partial<LiveCmsSettings>, label: string, e: FormEvent) {
    e.preventDefault();
    if (!canManage) return;
    setBusy(true);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const res = await fetch("/api/v1/admin/cms/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(extractApiErrorMessage(json, "Could not save page content."));
      setStatusMsg(`${label} saved and live on website.`);
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save page content.");
    } finally {
      setBusy(false);
    }
  }

  function openNewItem(kind: ItemKind, presetKind?: string) {
    const spec = KIND_SPECS[kind];
    const defaults: Record<string, unknown> = {};
    for (const f of spec.fields) {
      defaults[f.name] = f.defaultValue ?? (f.type === "checkbox" ? true : f.type === "number" ? 0 : "");
    }
    if (presetKind) defaults.kind = presetKind;
    setEditingKind(kind);
    setEditingItemId(null);
    setItemValues(defaults);
    setErrorMsg("");
    setStatusMsg("");
  }

  function openEditItem(kind: ItemKind, item: LiveCmsItem) {
    const spec = KIND_SPECS[kind];
    const next: Record<string, unknown> = {};
    for (const f of spec.fields) {
      const v = item[f.name];
      next[f.name] = v ?? (f.type === "checkbox" ? false : f.type === "number" ? 0 : "");
    }
    setEditingKind(kind);
    setEditingItemId(item.id);
    setItemValues(next);
    setErrorMsg("");
    setStatusMsg("");
  }

  async function submitLiveItem(e: FormEvent) {
    e.preventDefault();
    if (!editingKind || !canManage) return;
    setBusy(true);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const endpoint = editingItemId
        ? `/api/v1/admin/cms/items/${editingItemId}?kind=${editingKind}`
        : `/api/v1/admin/cms/items?kind=${editingKind}`;
      const res = await fetch(endpoint, {
        method: editingItemId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(itemValues),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(extractApiErrorMessage(json, "Could not save item."));
      setEditingKind(null);
      setEditingItemId(null);
      setStatusMsg("Live item saved and published to website.");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save item.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteLiveItem(kind: ItemKind, id: string) {
    if (!canManage) return;
    setBusy(true);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const res = await fetch(`/api/v1/admin/cms/items/${id}?kind=${kind}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(extractApiErrorMessage(json, "Could not delete item."));
      setConfirmDeleteKey(null);
      setStatusMsg("Live item deleted from website.");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not delete item.");
    } finally {
      setBusy(false);
    }
  }

  function renderLiveList(
    title: string,
    description: string,
    kind: ItemKind,
    items: LiveCmsItem[],
    presetSectionKind?: string,
  ) {
    const spec = KIND_SPECS[kind];
    return (
      <section className="overview-panel management-panel" key={title}>
        <div className="cms-modal-head" style={{ marginBottom: 14 }}>
          <div>
            <h3 style={{ margin: 0 }}>
              {title} ({items.length})
            </h3>
            <p className="muted-note">{description}</p>
          </div>
          {canManage && (
            <button type="button" disabled={busy} onClick={() => openNewItem(kind, presetSectionKind)}>
              {spec.addLabel}
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <div className="studio-empty">
            <p>No live items in this section yet.</p>
            {canManage && (
              <button type="button" onClick={() => openNewItem(kind, presetSectionKind)}>
                {spec.addLabel}
              </button>
            )}
          </div>
        ) : (
          <div className="cms-live-item-list">
            {items.map((item) => {
              const thumb = getThumbUrl(item);
              const heading = String(item.title ?? item.question ?? item.id);
              const sub = String(
                item.subtitle ?? item.summary ?? item.answer ?? item.description ?? "",
              ).slice(0, 140);
              const badgeText =
                typeof item.kind === "string"
                  ? item.kind
                  : typeof item.category === "string"
                    ? item.category
                    : typeof item.tabGroup === "string"
                      ? item.tabGroup
                      : typeof item.badge === "string"
                        ? item.badge
                        : typeof item.targetSurface === "string"
                          ? item.targetSurface
                          : null;
              const isPublishedFlag =
                typeof item.isPublished === "boolean"
                  ? item.isPublished
                  : typeof item.isActive === "boolean"
                    ? item.isActive
                    : true;
              const deleteKey = `${kind}:${item.id}`;

              return (
                <article className="cms-live-item-row" key={item.id}>
                  <div className="studio-block-thumb" style={{ width: 64, height: 48 }}>
                    {thumb ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={thumb} alt={heading} />
                    ) : (
                      <span>#{String(item.displayOrder ?? 0)}</span>
                    )}
                  </div>
                  <div className="cms-live-item-meta">
                    <div className="studio-block-tags">
                      {badgeText && <span className="studio-type-tag">{badgeText}</span>}
                      <StatusBadge status={isPublishedFlag ? "PUBLISHED" : "HIDDEN"} />
                    </div>
                    <strong>{heading}</strong>
                    {sub && <p>{sub}</p>}
                  </div>
                  {canManage && (
                    <div className="table-actions">
                      <button type="button" disabled={busy} onClick={() => openEditItem(kind, item)}>
                        <Icon name="edit" className="btn-icon" />
                        <span>Edit</span>
                      </button>
                      {confirmDeleteKey === deleteKey ? (
                        <>
                          <button
                            type="button"
                            className="btn-danger"
                            disabled={busy}
                            onClick={() => void deleteLiveItem(kind, item.id)}
                          >
                            Confirm
                          </button>
                          <button type="button" onClick={() => setConfirmDeleteKey(null)}>
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="btn-danger"
                          disabled={busy}
                          onClick={() => setConfirmDeleteKey(deleteKey)}
                        >
                          <Icon name="trash" className="btn-icon" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  function renderSettingsBlock() {
    if (pageKey === "home") {
      return (
        <section className="overview-panel management-panel">
          <div className="cms-modal-head" style={{ marginBottom: 12 }}>
            <div>
              <h3 style={{ margin: 0 }}>Live Homepage Hero, Headings &amp; Process Visual</h3>
              <p className="muted-note">
                Directly updates the top hero banner and main section headings currently shown on the Home page.
              </p>
            </div>
          </div>
          <form
            className="form-stack"
            onSubmit={(e) =>
              savePageSettings(
                {
                  heroEyebrow: settings.heroEyebrow,
                  heroTitle: settings.heroTitle,
                  heroSubtitle: settings.heroSubtitle,
                  heroImageUrl: settings.heroImageUrl,
                  heroCtaLabel: settings.heroCtaLabel,
                  heroCtaHref: settings.heroCtaHref,
                  homeServicesTitle: settings.homeServicesTitle,
                  homeServicesSubtitle: settings.homeServicesSubtitle,
                  homeProcessTitle: settings.homeProcessTitle,
                  homeProcessSubtitle: settings.homeProcessSubtitle,
                  processImageUrl: settings.processImageUrl,
                  homeIndustriesTitle: settings.homeIndustriesTitle,
                  homeIndustriesSubtitle: settings.homeIndustriesSubtitle,
                },
                "Home Page Hero & Headings",
                e,
              )
            }
          >
            <fieldset disabled={busy || !canManage}>
              <div className="cms-form-grid">
                <label>
                  Hero Eyebrow *
                  <input required maxLength={100} value={settings.heroEyebrow} onChange={(e) => setField("heroEyebrow", e.target.value)} />
                </label>
                <label>
                  Hero Headline *
                  <input required maxLength={200} value={settings.heroTitle} onChange={(e) => setField("heroTitle", e.target.value)} />
                </label>
                <label className="full-span">
                  Hero Subtitle *
                  <textarea required rows={2} maxLength={500} value={settings.heroSubtitle} onChange={(e) => setField("heroSubtitle", e.target.value)} />
                </label>
                <label>
                  Primary CTA Button Label *
                  <input required maxLength={60} value={settings.heroCtaLabel} onChange={(e) => setField("heroCtaLabel", e.target.value)} />
                </label>
                <label>
                  Primary CTA Link *
                  <input required maxLength={240} value={settings.heroCtaHref} onChange={(e) => setField("heroCtaHref", e.target.value)} />
                </label>
                <CmsImageField
                  label="Hero Banner Image *"
                  value={settings.heroImageUrl}
                  required
                  disabled={busy || !canManage}
                  spec={CMS_IMAGE_SPECS.hero}
                  onChange={(url) => setField("heroImageUrl", url)}
                />
                <label>
                  Services Section Title
                  <input maxLength={160} value={settings.homeServicesTitle ?? ""} onChange={(e) => setField("homeServicesTitle", e.target.value || null)} />
                </label>
                <label>
                  Services Section Subtitle
                  <input maxLength={300} value={settings.homeServicesSubtitle ?? ""} onChange={(e) => setField("homeServicesSubtitle", e.target.value || null)} />
                </label>
                <label>
                  How It Works Title
                  <input maxLength={160} value={settings.homeProcessTitle ?? ""} onChange={(e) => setField("homeProcessTitle", e.target.value || null)} />
                </label>
                <label>
                  How It Works Subtitle
                  <input maxLength={300} value={settings.homeProcessSubtitle ?? ""} onChange={(e) => setField("homeProcessSubtitle", e.target.value || null)} />
                </label>
                <CmsImageField
                  label="How It Works Illustration"
                  value={settings.processImageUrl ?? ""}
                  disabled={busy || !canManage}
                  spec={CMS_IMAGE_SPECS.card}
                  onChange={(url) => setField("processImageUrl", url || null)}
                />
                <label>
                  Sectors Section Title
                  <input maxLength={160} value={settings.homeIndustriesTitle ?? ""} onChange={(e) => setField("homeIndustriesTitle", e.target.value || null)} />
                </label>
                <label>
                  Sectors Section Subtitle
                  <input maxLength={300} value={settings.homeIndustriesSubtitle ?? ""} onChange={(e) => setField("homeIndustriesSubtitle", e.target.value || null)} />
                </label>
              </div>
              {canManage && (
                <div className="actions" style={{ marginTop: 14 }}>
                  <button type="submit" disabled={busy}>{busy ? "Saving…" : "Save Home Hero & Headings"}</button>
                </div>
              )}
            </fieldset>
          </form>
        </section>
      );
    }

    if (pageKey === "about") {
      return (
        <section className="overview-panel management-panel">
          <div className="cms-modal-head" style={{ marginBottom: 12 }}>
            <div>
              <h3 style={{ margin: 0 }}>Live About Us Story, Mission &amp; Vision</h3>
              <p className="muted-note">Currently visible on the public About Us page.</p>
            </div>
          </div>
          <form
            className="form-stack"
            onSubmit={(e) =>
              savePageSettings(
                {
                  aboutStoryTitle: settings.aboutStoryTitle,
                  aboutStoryBody: settings.aboutStoryBody,
                  aboutStoryImageUrl: settings.aboutStoryImageUrl,
                  aboutMissionTitle: settings.aboutMissionTitle,
                  aboutMissionBody: settings.aboutMissionBody,
                  aboutVisionTitle: settings.aboutVisionTitle,
                  aboutVisionBody: settings.aboutVisionBody,
                },
                "About Us Story & Mission",
                e,
              )
            }
          >
            <fieldset disabled={busy || !canManage}>
              <div className="cms-form-grid">
                <label>
                  Story Heading *
                  <input required maxLength={120} value={settings.aboutStoryTitle} onChange={(e) => setField("aboutStoryTitle", e.target.value)} />
                </label>
                <CmsImageField
                  label="About Us Visual *"
                  value={settings.aboutStoryImageUrl}
                  required
                  disabled={busy || !canManage}
                  spec={CMS_IMAGE_SPECS.card}
                  onChange={(url) => setField("aboutStoryImageUrl", url)}
                />
                <label className="full-span">
                  Story Body Copy *
                  <textarea required rows={4} maxLength={4000} value={settings.aboutStoryBody} onChange={(e) => setField("aboutStoryBody", e.target.value)} />
                </label>
                <label>
                  Mission Heading *
                  <input required maxLength={120} value={settings.aboutMissionTitle} onChange={(e) => setField("aboutMissionTitle", e.target.value)} />
                </label>
                <label>
                  Vision Heading *
                  <input required maxLength={120} value={settings.aboutVisionTitle} onChange={(e) => setField("aboutVisionTitle", e.target.value)} />
                </label>
                <label>
                  Mission Statement *
                  <textarea required rows={3} maxLength={1000} value={settings.aboutMissionBody} onChange={(e) => setField("aboutMissionBody", e.target.value)} />
                </label>
                <label>
                  Vision Statement *
                  <textarea required rows={3} maxLength={1000} value={settings.aboutVisionBody} onChange={(e) => setField("aboutVisionBody", e.target.value)} />
                </label>
              </div>
              {canManage && (
                <div className="actions" style={{ marginTop: 14 }}>
                  <button type="submit" disabled={busy}>{busy ? "Saving…" : "Save About Us Content"}</button>
                </div>
              )}
            </fieldset>
          </form>
        </section>
      );
    }

    if (pageKey === "services") {
      return (
        <section className="overview-panel management-panel">
          <div className="cms-modal-head" style={{ marginBottom: 12 }}>
            <div>
              <h3 style={{ margin: 0 }}>Live Services Top Banner &amp; Custom Request Box</h3>
              <p className="muted-note">Controls the top banner on /services and links directly to catalogue management.</p>
            </div>
          </div>
          <form
            className="form-stack"
            onSubmit={(e) =>
              savePageSettings(
                {
                  servicesBannerTitle: settings.servicesBannerTitle,
                  servicesBannerSubtitle: settings.servicesBannerSubtitle,
                  servicesBannerImageUrl: settings.servicesBannerImageUrl,
                  customTestTitle: settings.customTestTitle,
                  customTestSubtitle: settings.customTestSubtitle,
                },
                "Services Page Banner",
                e,
              )
            }
          >
            <fieldset disabled={busy || !canManage}>
              <div className="cms-form-grid">
                <label>
                  Services Banner Heading
                  <input maxLength={160} value={settings.servicesBannerTitle ?? ""} onChange={(e) => setField("servicesBannerTitle", e.target.value || null)} />
                </label>
                <label>
                  Services Banner Subtitle
                  <input maxLength={300} value={settings.servicesBannerSubtitle ?? ""} onChange={(e) => setField("servicesBannerSubtitle", e.target.value || null)} />
                </label>
                <CmsImageField
                  label="Services Header Banner Image"
                  value={settings.servicesBannerImageUrl ?? ""}
                  disabled={busy || !canManage}
                  spec={CMS_IMAGE_SPECS.pageBanner}
                  onChange={(url) => setField("servicesBannerImageUrl", url || null)}
                />
                <label>
                  Custom Test Inquiry Heading
                  <input maxLength={160} value={settings.customTestTitle ?? ""} onChange={(e) => setField("customTestTitle", e.target.value || null)} />
                </label>
                <label className="full-span">
                  Custom Test Inquiry Subtitle
                  <input maxLength={300} value={settings.customTestSubtitle ?? ""} onChange={(e) => setField("customTestSubtitle", e.target.value || null)} />
                </label>
              </div>
              <div className="cms-shortcut-links">
                <Link href="/admin/catalogue/categories" className="action-pill">Manage Test Categories →</Link>
                <Link href="/admin/catalogue/tests" className="action-pill">Manage Lab Tests &amp; Pricing →</Link>
                <Link href="/admin/catalogue/packages" className="action-pill">Manage Bundled Packages →</Link>
              </div>
              {canManage && (
                <div className="actions" style={{ marginTop: 14 }}>
                  <button type="submit" disabled={busy}>{busy ? "Saving…" : "Save Services Banner"}</button>
                </div>
              )}
            </fieldset>
          </form>
        </section>
      );
    }

    if (pageKey === "contact") {
      return (
        <section className="overview-panel management-panel">
          <div className="cms-modal-head" style={{ marginBottom: 12 }}>
            <div>
              <h3 style={{ margin: 0 }}>Live Contact Banner, Official Details &amp; Footer Branding</h3>
              <p className="muted-note">Updates phone, email, lab address, and contact banner shown across website and footer.</p>
            </div>
            <Link href="/admin/cms/enquiries" className="action-pill">Open Website Enquiries →</Link>
          </div>
          <form
            className="form-stack"
            onSubmit={(e) =>
              savePageSettings(
                {
                  contactBannerTitle: settings.contactBannerTitle,
                  contactBannerSubtitle: settings.contactBannerSubtitle,
                  contactBannerImageUrl: settings.contactBannerImageUrl,
                  contactIntroTitle: settings.contactIntroTitle,
                  contactIntroBody: settings.contactIntroBody,
                  phone: settings.phone,
                  email: settings.email,
                  address: settings.address,
                  brandName: settings.brandName,
                  brandTagline: settings.brandTagline,
                  footerTagline: settings.footerTagline,
                  copyrightText: settings.copyrightText,
                  logoUrl: settings.logoUrl,
                },
                "Contact & Brand Details",
                e,
              )
            }
          >
            <fieldset disabled={busy || !canManage}>
              <div className="cms-form-grid">
                <label>
                  Contact Banner Heading
                  <input maxLength={160} value={settings.contactBannerTitle ?? ""} onChange={(e) => setField("contactBannerTitle", e.target.value || null)} />
                </label>
                <label>
                  Contact Banner Subtitle
                  <input maxLength={300} value={settings.contactBannerSubtitle ?? ""} onChange={(e) => setField("contactBannerSubtitle", e.target.value || null)} />
                </label>
                <CmsImageField
                  label="Contact Banner Image"
                  value={settings.contactBannerImageUrl ?? ""}
                  disabled={busy || !canManage}
                  spec={CMS_IMAGE_SPECS.pageBanner}
                  onChange={(url) => setField("contactBannerImageUrl", url || null)}
                />
                <label>
                  Contact Phone *
                  <input required maxLength={40} value={settings.phone} onChange={(e) => setField("phone", e.target.value)} />
                </label>
                <label>
                  Contact Email *
                  <input required type="email" maxLength={254} value={settings.email} onChange={(e) => setField("email", e.target.value)} />
                </label>
                <label className="full-span">
                  Laboratory Address *
                  <input required maxLength={240} value={settings.address} onChange={(e) => setField("address", e.target.value)} />
                </label>
                <label>
                  Contact Intro Title
                  <input maxLength={160} value={settings.contactIntroTitle ?? ""} onChange={(e) => setField("contactIntroTitle", e.target.value || null)} />
                </label>
                <label>
                  Footer Tagline *
                  <input required maxLength={200} value={settings.footerTagline} onChange={(e) => setField("footerTagline", e.target.value)} />
                </label>
                <label className="full-span">
                  Contact Intro Message
                  <textarea rows={2} maxLength={400} value={settings.contactIntroBody ?? ""} onChange={(e) => setField("contactIntroBody", e.target.value || null)} />
                </label>
                <CmsImageField
                  label="Brand Logo *"
                  value={settings.logoUrl}
                  required
                  disabled={busy || !canManage}
                  spec={CMS_IMAGE_SPECS.logo}
                  onChange={(url) => setField("logoUrl", url)}
                />
                <label>
                  Copyright Text *
                  <input required maxLength={160} value={settings.copyrightText} onChange={(e) => setField("copyrightText", e.target.value)} />
                </label>
              </div>
              {canManage && (
                <div className="actions" style={{ marginTop: 14 }}>
                  <button type="submit" disabled={busy}>{busy ? "Saving…" : "Save Contact & Brand Settings"}</button>
                </div>
              )}
            </fieldset>
          </form>
        </section>
      );
    }

    if (pageKey === "privacy" || pageKey === "terms") {
      const isPrivacy = pageKey === "privacy";
      return (
        <section className="overview-panel management-panel">
          <div className="cms-modal-head" style={{ marginBottom: 12 }}>
            <div>
              <h3 style={{ margin: 0 }}>{isPrivacy ? "Live Privacy Policy" : "Live Terms & Conditions"}</h3>
              <p className="muted-note">Currently published on the website legal page.</p>
            </div>
          </div>
          <form
            className="form-stack"
            onSubmit={(e) =>
              savePageSettings(
                isPrivacy
                  ? { privacyPolicyTitle: settings.privacyPolicyTitle, privacyPolicyBody: settings.privacyPolicyBody }
                  : { termsTitle: settings.termsTitle, termsBody: settings.termsBody },
                isPrivacy ? "Privacy Policy" : "Terms & Conditions",
                e,
              )
            }
          >
            <fieldset disabled={busy || !canManage}>
              <div className="cms-form-grid">
                <label className="full-span">
                  Page Title *
                  <input
                    required
                    maxLength={120}
                    value={isPrivacy ? settings.privacyPolicyTitle : settings.termsTitle}
                    onChange={(e) =>
                      setField(isPrivacy ? "privacyPolicyTitle" : "termsTitle", e.target.value)
                    }
                  />
                </label>
                <label className="full-span">
                  Policy Content *
                  <textarea
                    required
                    rows={10}
                    maxLength={6000}
                    value={isPrivacy ? settings.privacyPolicyBody : settings.termsBody}
                    onChange={(e) =>
                      setField(isPrivacy ? "privacyPolicyBody" : "termsBody", e.target.value)
                    }
                  />
                </label>
              </div>
              {canManage && (
                <div className="actions" style={{ marginTop: 14 }}>
                  <button type="submit" disabled={busy}>{busy ? "Saving…" : "Save Legal Content"}</button>
                </div>
              )}
            </fieldset>
          </form>
        </section>
      );
    }

    const bannerMap: Record<
      string,
      {
        label: string;
        titleKey: keyof LiveCmsSettings;
        subtitleKey: keyof LiveCmsSettings;
        imageKey: keyof LiveCmsSettings;
      }
    > = {
      sectors: {
        label: "Sectors We Serve Top Banner",
        titleKey: "sectorsBannerTitle",
        subtitleKey: "sectorsBannerSubtitle",
        imageKey: "sectorsBannerImageUrl",
      },
      certifications: {
        label: "Certifications Top Banner",
        titleKey: "certificationsBannerTitle",
        subtitleKey: "certificationsBannerSubtitle",
        imageKey: "certificationsBannerImageUrl",
      },
      blog: {
        label: "Blog Page Top Banner",
        titleKey: "blogBannerTitle",
        subtitleKey: "blogBannerSubtitle",
        imageKey: "blogBannerImageUrl",
      },
      news: {
        label: "News Page Top Banner",
        titleKey: "newsBannerTitle",
        subtitleKey: "newsBannerSubtitle",
        imageKey: "newsBannerImageUrl",
      },
      resources: {
        label: "Resources Page Top Banner",
        titleKey: "resourcesBannerTitle",
        subtitleKey: "resourcesBannerSubtitle",
        imageKey: "resourcesBannerImageUrl",
      },
    };

    const bannerMeta = bannerMap[pageKey];
    if (!bannerMeta) return null;

    return (
      <section className="overview-panel management-panel">
        <div className="cms-modal-head" style={{ marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0 }}>{bannerMeta.label}</h3>
            <p className="muted-note">Currently visible at the top of this website page.</p>
          </div>
        </div>
        <form
          className="form-stack"
          onSubmit={(e) =>
            savePageSettings(
              {
                [bannerMeta.titleKey]: settings[bannerMeta.titleKey],
                [bannerMeta.subtitleKey]: settings[bannerMeta.subtitleKey],
                [bannerMeta.imageKey]: settings[bannerMeta.imageKey],
              },
              bannerMeta.label,
              e,
            )
          }
        >
          <fieldset disabled={busy || !canManage}>
            <div className="cms-form-grid">
              <label>
                Banner Heading
                <input
                  maxLength={160}
                  value={String(settings[bannerMeta.titleKey] ?? "")}
                  onChange={(e) => setField(bannerMeta.titleKey, e.target.value || null)}
                />
              </label>
              <label>
                Banner Subtitle
                <input
                  maxLength={300}
                  value={String(settings[bannerMeta.subtitleKey] ?? "")}
                  onChange={(e) => setField(bannerMeta.subtitleKey, e.target.value || null)}
                />
              </label>
              <CmsImageField
                label="Banner Background Image"
                value={String(settings[bannerMeta.imageKey] ?? "")}
                disabled={busy || !canManage}
                spec={CMS_IMAGE_SPECS.pageBanner}
                onChange={(url) => setField(bannerMeta.imageKey, url || null)}
              />
            </div>
            {canManage && (
              <div className="actions" style={{ marginTop: 14 }}>
                <button type="submit" disabled={busy}>{busy ? "Saving…" : `Save ${bannerMeta.label}`}</button>
              </div>
            )}
          </fieldset>
        </form>
      </section>
    );
  }

  function renderPageCollections() {
    switch (pageKey) {
      case "home":
        return (
          <>
            {renderLiveList(
              "Live Promo Banners",
              "Promotional banners shown in Homepage & Mobile App carousels.",
              "banners",
              live.banners,
            )}
            {renderLiveList(
              "Live Benefit Cards, Steps & Trust Points",
              "Currently rendered cards for Key Benefits, How It Works, and Why Choose Us on the Home page.",
              "sections",
              live.sections.filter((s) => HOME_SECTION_KINDS.has(String(s.kind))),
              "BENEFIT",
            )}
          </>
        );
      case "about":
        return renderLiveList(
          "Live About Page Stats Strip",
          "Number highlight cards rendered below the About Us mission & vision.",
          "sections",
          live.sections.filter((s) => s.kind === "STAT"),
          "STAT",
        );
      case "services":
        return renderLiveList(
          "Live Service Highlights",
          "Additional lab highlight strips shown on the Services page.",
          "sections",
          live.sections.filter((s) => s.kind === "SERVICE_HIGHLIGHT"),
          "SERVICE_HIGHLIGHT",
        );
      case "sectors":
        return renderLiveList(
          "Live Industry Sectors",
          "Clickable sector cards rendered on /sectors and featured on Home.",
          "sectors",
          live.sectors,
        );
      case "certifications":
        return renderLiveList(
          "Live Certifications & Plans",
          "Standards, accreditation notes, and plans displayed on /certifications.",
          "certifications",
          live.certifications,
        );
      case "blog":
        return renderLiveList(
          "Live Blog Posts",
          "Scientific articles shown on /blog and featured homepage strips.",
          "blogs",
          live.blogs,
        );
      case "news":
        return renderLiveList(
          "Live News Articles",
          "Lab news and announcements shown on /news.",
          "news",
          live.news,
        );
      case "resources":
        return renderLiveList(
          "Live Downloadable Guides",
          "Sampling manuals and resources listed on /resources.",
          "resources",
          live.resources,
        );
      case "faq":
        return renderLiveList(
          "Live FAQs",
          "Customer questions and answers displayed on /faq.",
          "faqs",
          live.faqs,
        );
      default:
        return null;
    }
  }

  return (
    <>
      {statusMsg && (
        <div className="cms-inline-success-banner" role="status">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="cms-inline-error-banner" role="alert">
          {errorMsg}
        </div>
      )}

      {editingKind && (
        <section className="overview-panel management-panel cms-section-editor">
          <div className="cms-modal-head">
            <div>
              <p className="eyebrow">{editingItemId ? "EDIT LIVE ITEM" : "NEW LIVE ITEM"}</p>
              <h3 style={{ margin: 0 }}>{KIND_SPECS[editingKind].heading}</h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingKind(null);
                setEditingItemId(null);
              }}
            >
              Cancel
            </button>
          </div>
          <form className="form-stack" onSubmit={submitLiveItem}>
            <fieldset disabled={busy}>
              <div className="cms-form-grid">
                {KIND_SPECS[editingKind].fields.map((field) => {
                  const val = itemValues[field.name];
                  if (field.type === "checkbox") {
                    return (
                      <label className="checkbox-inline" key={field.name}>
                        <input
                          type="checkbox"
                          checked={Boolean(val)}
                          onChange={(e) =>
                            setItemValues((prev) => ({ ...prev, [field.name]: e.target.checked }))
                          }
                        />
                        {field.label}
                      </label>
                    );
                  }
                  if (field.type === "image") {
                    return (
                      <CmsImageField
                        key={field.name}
                        label={field.label + (field.required ? " *" : "")}
                        value={String(val ?? "")}
                        required={field.required}
                        disabled={busy}
                        spec={editingKind === "banners" ? CMS_IMAGE_SPECS.promoBanner : CMS_IMAGE_SPECS.card}
                        onChange={(url) =>
                          setItemValues((prev) => ({ ...prev, [field.name]: url }))
                        }
                      />
                    );
                  }
                  if (field.type === "select") {
                    return (
                      <label key={field.name}>
                        {field.label}
                        <select
                          value={String(val ?? "")}
                          onChange={(e) =>
                            setItemValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                          }
                        >
                          {(field.options ?? []).map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    );
                  }
                  if (field.type === "textarea") {
                    return (
                      <label key={field.name} className={field.fullSpan ? "full-span" : ""}>
                        {field.label}
                        {field.required ? " *" : ""}
                        <textarea
                          rows={field.name === "content" ? 7 : 3}
                          required={field.required}
                          maxLength={field.maxLength}
                          value={String(val ?? "")}
                          onChange={(e) =>
                            setItemValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                          }
                        />
                      </label>
                    );
                  }
                  return (
                    <label key={field.name} className={field.fullSpan ? "full-span" : ""}>
                      {field.label}
                      {field.required ? " *" : ""}
                      <input
                        type={field.type === "number" ? "number" : "text"}
                        required={field.required}
                        maxLength={field.maxLength}
                        placeholder={field.placeholder}
                        value={String(val ?? "")}
                        onChange={(e) => {
                          const nextVal = field.type === "number" ? Number(e.target.value) : e.target.value;
                          setItemValues((prev) => {
                            const updated = { ...prev, [field.name]: nextVal };
                            if (
                              field.name === "title" &&
                              !editingItemId &&
                              "slug" in prev &&
                              (!prev.slug || prev.slug === toSlug(String(prev.title ?? "")))
                            ) {
                              updated.slug = toSlug(String(nextVal));
                            }
                            return updated;
                          });
                        }}
                      />
                    </label>
                  );
                })}
              </div>
              <div className="actions" style={{ marginTop: 14 }}>
                <button type="submit" disabled={busy}>
                  {busy ? "Saving…" : editingItemId ? "Save Changes Live" : "Create & Publish Live"}
                </button>
              </div>
            </fieldset>
          </form>
        </section>
      )}

      {renderSettingsBlock()}
      {renderPageCollections()}
    </>
  );
}
