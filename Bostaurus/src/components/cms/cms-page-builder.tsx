"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CmsImageField, CMS_IMAGE_SPECS } from "./cms-image-field";
import {
  CmsLivePagePanel,
  getLivePageItemCount,
  type LiveCmsBundle,
} from "./cms-live-page-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { Icon } from "@/components/ui/icon";
import { extractApiErrorMessage } from "@/lib/form-validation";

export type BuilderSectionType =
  | "TITLE_IMAGE"
  | "TITLE_DESC_IMAGE"
  | "BANNER_CTA"
  | "IMAGE_GALLERY"
  | "SERVICE_CARDS"
  | "FEATURE_GRID"
  | "TEXT_IMAGE_SPLIT"
  | "CUSTOM_CONTENT";

export type BuilderSectionItem = {
  title: string;
  description: string;
  imageUrl: string;
  imageAlt: string;
  badge: string;
  ctaLabel: string;
  ctaHref: string;
};

export type BuilderPageConfig = {
  pageKey: string;
  label: string;
  routePath: string;
  metaTitle: string;
  metaDescription: string;
  canonicalPath: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImageUrl: string | null;
  keywords: string | null;
  noIndex: boolean;
};

export type BuilderPageSection = {
  id: string;
  pageKey: string;
  sectionType: BuilderSectionType;
  title: string;
  subtitle: string | null;
  description: string | null;
  imageUrl: string | null;
  imageAlt: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  layoutVariant: string | null;
  items: unknown;
  status: "DRAFT" | "PUBLISHED";
  isEnabled: boolean;
  displayOrder: number;
};

export type BuilderCapabilities = {
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canUpload: boolean;
  canPublish: boolean;
  canSeo: boolean;
};

const SECTION_PRESETS: Array<{
  type: BuilderSectionType;
  friendlyName: string;
  shortDesc: string;
  requiresImage: boolean;
  usesItems: boolean;
  supportsCta: boolean;
  supportsDescription: boolean;
}> = [
  {
    type: "TITLE_DESC_IMAGE",
    friendlyName: "Story Block (Heading + Text + Photo)",
    shortDesc: "Great for explaining a lab service, story, or farm solution.",
    requiresImage: true,
    usesItems: false,
    supportsCta: true,
    supportsDescription: true,
  },
  {
    type: "BANNER_CTA",
    friendlyName: "Promo Banner with Button",
    shortDesc: "Full-width highlight banner with headline and action button.",
    requiresImage: true,
    usesItems: false,
    supportsCta: true,
    supportsDescription: true,
  },
  {
    type: "TEXT_IMAGE_SPLIT",
    friendlyName: "Two-Column Image & Text",
    shortDesc: "Side-by-side layout where you can choose Image Left or Right.",
    requiresImage: true,
    usesItems: false,
    supportsCta: true,
    supportsDescription: true,
  },
  {
    type: "SERVICE_CARDS",
    friendlyName: "Cards Row (Services / Tests)",
    shortDesc: "Add multiple cards with badges, images, and action links.",
    requiresImage: false,
    usesItems: true,
    supportsCta: true,
    supportsDescription: true,
  },
  {
    type: "FEATURE_GRID",
    friendlyName: "Highlights / Benefits Grid",
    shortDesc: "Clean multi-column feature cards for trust points or steps.",
    requiresImage: false,
    usesItems: true,
    supportsCta: false,
    supportsDescription: true,
  },
  {
    type: "IMAGE_GALLERY",
    friendlyName: "Photo Gallery",
    shortDesc: "Showcase lab facilities, instruments, or field photographs.",
    requiresImage: false,
    usesItems: true,
    supportsCta: false,
    supportsDescription: false,
  },
  {
    type: "TITLE_IMAGE",
    friendlyName: "Title & Large Visual",
    shortDesc: "Simple bold title paired with a wide feature photograph.",
    requiresImage: true,
    usesItems: false,
    supportsCta: false,
    supportsDescription: false,
  },
  {
    type: "CUSTOM_CONTENT",
    friendlyName: "Text Article / Announcement",
    shortDesc: "Flexible written content block with optional photo and button.",
    requiresImage: false,
    usesItems: false,
    supportsCta: true,
    supportsDescription: true,
  },
];

const CORE_PAGES: Array<{ key: string; title: string }> = [
  { key: "home", title: "Home Page" },
  { key: "about", title: "About Us" },
  { key: "services", title: "Services" },
  { key: "contact", title: "Contact Us" },
];

const EXTRA_PAGES: Array<{ key: string; title: string }> = [
  { key: "sectors", title: "Sectors We Serve" },
  { key: "certifications", title: "Certifications" },
  { key: "blog", title: "Blog" },
  { key: "news", title: "News" },
  { key: "resources", title: "Resources" },
  { key: "faq", title: "FAQs" },
  { key: "privacy", title: "Privacy Policy" },
  { key: "terms", title: "Terms & Conditions" },
];

function emptyItem(): BuilderSectionItem {
  return {
    title: "",
    description: "",
    imageUrl: "",
    imageAlt: "",
    badge: "",
    ctaLabel: "",
    ctaHref: "",
  };
}

function normalizeItems(raw: unknown): BuilderSectionItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((entry) => {
    const o = typeof entry === "object" && entry !== null ? (entry as Record<string, unknown>) : {};
    return {
      title: typeof o.title === "string" ? o.title : "",
      description: typeof o.description === "string" ? o.description : "",
      imageUrl: typeof o.imageUrl === "string" ? o.imageUrl : "",
      imageAlt: typeof o.imageAlt === "string" ? o.imageAlt : "",
      badge: typeof o.badge === "string" ? o.badge : "",
      ctaLabel: typeof o.ctaLabel === "string" ? o.ctaLabel : "",
      ctaHref: typeof o.ctaHref === "string" ? o.ctaHref : "",
    };
  });
}

export function CmsPageBuilder({
  allowedKeys,
  configs,
  sectionsByPage,
  capabilities,
  liveCms,
  canManageCoreCms,
}: {
  allowedKeys: string[];
  configs: Record<string, BuilderPageConfig>;
  sectionsByPage: Record<string, BuilderPageSection[]>;
  capabilities: BuilderCapabilities;
  liveCms: LiveCmsBundle;
  canManageCoreCms: boolean;
}) {
  const router = useRouter();
  const visibleCore = CORE_PAGES.filter((p) => allowedKeys.includes(p.key));
  const visibleExtra = EXTRA_PAGES.filter((p) => allowedKeys.includes(p.key));
  const defaultKey = visibleCore[0]?.key ?? visibleExtra[0]?.key ?? allowedKeys[0] ?? "home";

  const [activeKey, setActiveKey] = useState<string>(defaultKey);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [previewSection, setPreviewSection] = useState<BuilderPageSection | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [seoOpen, setSeoOpen] = useState(false);

  // Add / Edit Section Form state
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sectionType, setSectionType] = useState<BuilderSectionType>("TITLE_DESC_IMAGE");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const [ctaLabel, setCtaLabel] = useState("");
  const [ctaHref, setCtaHref] = useState("");
  const [layoutVariant, setLayoutVariant] = useState("IMAGE_RIGHT");
  const [isEnabled, setIsEnabled] = useState(true);
  const [items, setItems] = useState<BuilderSectionItem[]>([]);

  const currentConfig = configs[activeKey];
  const [seoDraft, setSeoDraft] = useState<Record<string, BuilderPageConfig>>(() => configs);
  const activeSeo = seoDraft[activeKey] ?? currentConfig;

  const currentSections = sectionsByPage[activeKey] ?? [];
  const activePreset = SECTION_PRESETS.find((m) => m.type === sectionType) ?? SECTION_PRESETS[0];

  function selectPageTab(key: string) {
    setActiveKey(key);
    setFormOpen(false);
    setEditingId(null);
    setConfirmDeleteId(null);
    setSeoOpen(false);
    setStatusMsg("");
    setErrorMsg("");
  }

  function openNewSectionForm(presetType: BuilderSectionType = "TITLE_DESC_IMAGE") {
    setEditingId(null);
    setSectionType(presetType);
    setTitle("");
    setSubtitle("");
    setDescription("");
    setImageUrl("");
    setImageAlt("");
    setCtaLabel("");
    setCtaHref("");
    setLayoutVariant("IMAGE_RIGHT");
    setIsEnabled(true);
    setItems([emptyItem()]);
    setFormOpen(true);
    setErrorMsg("");
    setStatusMsg("");
  }

  function openEditSectionForm(sec: BuilderPageSection) {
    setEditingId(sec.id);
    setSectionType(sec.sectionType);
    setTitle(sec.title);
    setSubtitle(sec.subtitle ?? "");
    setDescription(sec.description ?? "");
    setImageUrl(sec.imageUrl ?? "");
    setImageAlt(sec.imageAlt ?? "");
    setCtaLabel(sec.ctaLabel ?? "");
    setCtaHref(sec.ctaHref ?? "");
    setLayoutVariant(sec.layoutVariant ?? "IMAGE_RIGHT");
    setIsEnabled(sec.isEnabled);
    const parsed = normalizeItems(sec.items);
    setItems(parsed.length > 0 ? parsed : [emptyItem()]);
    setFormOpen(true);
    setErrorMsg("");
    setStatusMsg("");
  }

  function validateClientSection(): string | null {
    if (title.trim().length < 2) return "Please enter a clear section heading (at least 2 characters).";
    if (activePreset.requiresImage && !imageUrl.trim()) {
      return "This layout requires an uploaded photo or valid image URL.";
    }
    if ((activePreset.requiresImage || imageUrl.trim()) && !imageAlt.trim()) {
      return "Add brief photo description (Alt Text) for accessibility and Google Search.";
    }
    if (sectionType === "BANNER_CTA" && ((ctaLabel.trim() && !ctaHref.trim()) || (!ctaLabel.trim() && ctaHref.trim()))) {
      return "Fill in both the Button Label and Button Link, or leave both blank.";
    }
    if (sectionType === "IMAGE_GALLERY") {
      if (items.length === 0) return "Add at least one gallery photo.";
      if (items.some((i) => !i.imageUrl.trim() || !i.imageAlt.trim())) {
        return "Every gallery photo needs an image and description (Alt Text).";
      }
    }
    if (sectionType === "SERVICE_CARDS" || sectionType === "FEATURE_GRID") {
      if (items.length === 0) return "Add at least one card.";
      if (items.some((i) => !i.title.trim())) return "Every card needs a title.";
      if (items.some((i) => i.imageUrl.trim() && !i.imageAlt.trim())) {
        return "Any card with an image also needs Alt Text.";
      }
    }
    return null;
  }

  async function submitSection(publishNow: boolean) {
    setErrorMsg("");
    setStatusMsg("");
    const validationErr = validateClientSection();
    if (validationErr) {
      setErrorMsg(validationErr);
      return;
    }

    const cleanItems = activePreset.usesItems
      ? items.filter((i) => i.title.trim() || i.imageUrl.trim())
      : [];

    const payload = {
      sectionType,
      title: title.trim(),
      subtitle: subtitle.trim() || null,
      description: description.trim() || null,
      imageUrl: imageUrl.trim() || null,
      imageAlt: imageAlt.trim() || null,
      ctaLabel: ctaLabel.trim() || null,
      ctaHref: ctaHref.trim() || null,
      layoutVariant,
      items: cleanItems,
      isEnabled,
      publishNow,
    };

    setBusy(true);
    try {
      const endpoint = editingId
        ? `/api/v1/admin/cms/pages/${activeKey}/sections/${editingId}`
        : `/api/v1/admin/cms/pages/${activeKey}/sections`;
      const res = await fetch(endpoint, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(extractApiErrorMessage(json, "Could not save section."));
      setFormOpen(false);
      setEditingId(null);
      setStatusMsg(publishNow ? "Published live to the public website." : "Saved as draft.");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save section.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleEnabled(sec: BuilderPageSection) {
    setBusy(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      const res = await fetch(`/api/v1/admin/cms/pages/${activeKey}/sections/${sec.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isEnabled: !sec.isEnabled }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(extractApiErrorMessage(json, "Failed to update visibility."));
      setStatusMsg(sec.isEnabled ? "Section hidden from website." : "Section is now visible.");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update visibility.");
    } finally {
      setBusy(false);
    }
  }

  async function publishSection(sec: BuilderPageSection) {
    setBusy(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      const res = await fetch(`/api/v1/admin/cms/pages/${activeKey}/sections/${sec.id}/publish`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(extractApiErrorMessage(json, "Failed to publish section."));
      setStatusMsg(`"${sec.title}" is now live on the website.`);
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to publish section.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteSection(id: string) {
    setBusy(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      const res = await fetch(`/api/v1/admin/cms/pages/${activeKey}/sections/${id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(extractApiErrorMessage(json, "Failed to delete section."));
      setConfirmDeleteId(null);
      setStatusMsg("Section removed.");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete section.");
    } finally {
      setBusy(false);
    }
  }

  async function reorderByIds(nextIds: string[]) {
    setBusy(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      const res = await fetch(`/api/v1/admin/cms/pages/${activeKey}/sections/reorder`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sectionIds: nextIds }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(extractApiErrorMessage(json, "Failed to reorder sections."));
      setStatusMsg("Display order saved.");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to reorder sections.");
    } finally {
      setBusy(false);
    }
  }

  function moveSection(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= currentSections.length) return;
    const ids = currentSections.map((s) => s.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(target, 0, moved);
    void reorderByIds(ids);
  }

  function handleDropOn(targetId: string) {
    if (!draggedId || draggedId === targetId) return;
    const ids = currentSections.map((s) => s.id);
    const fromIdx = ids.indexOf(draggedId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, draggedId);
    setDraggedId(null);
    void reorderByIds(ids);
  }

  async function saveSeo(e: FormEvent) {
    e.preventDefault();
    if (!activeSeo) return;
    setBusy(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      const res = await fetch(`/api/v1/admin/cms/pages/${activeKey}/seo`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          metaTitle: activeSeo.metaTitle,
          metaDescription: activeSeo.metaDescription,
          canonicalPath: activeSeo.canonicalPath || null,
          ogTitle: activeSeo.ogTitle || null,
          ogDescription: activeSeo.ogDescription || null,
          ogImageUrl: activeSeo.ogImageUrl || null,
          keywords: activeSeo.keywords || null,
          noIndex: Boolean(activeSeo.noIndex),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(extractApiErrorMessage(json, "Could not save SEO settings."));
      setStatusMsg(`Search & Social SEO saved for ${activeSeo.label}.`);
      setSeoOpen(false);
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save SEO settings.");
    } finally {
      setBusy(false);
    }
  }

  function updateSeoField<K extends keyof BuilderPageConfig>(field: K, value: BuilderPageConfig[K]) {
    setSeoDraft((prev) => {
      const base = prev[activeKey] ?? currentConfig;
      if (!base) return prev;
      return { ...prev, [activeKey]: { ...base, [field]: value } };
    });
  }

  if (allowedKeys.length === 0) {
    return (
      <section className="overview-panel">
        <p className="muted-note">You do not have permission to view or edit any website pages.</p>
      </section>
    );
  }

  return (
    <div className="studio-layout">
      {/* Clean Left Page Switcher */}
      <aside className="studio-sidebar" aria-label="Website Pages">
        <p className="studio-rail-label">Main Website Pages</p>
        <div className="studio-page-list">
          {visibleCore.map((p) => {
            const count =
              getLivePageItemCount(p.key, liveCms) + (sectionsByPage[p.key] ?? []).length;
            return (
              <button
                key={p.key}
                type="button"
                className={`studio-page-item ${activeKey === p.key ? "is-active" : ""}`}
                onClick={() => selectPageTab(p.key)}
              >
                <span>{p.title}</span>
                <span className="studio-count">{count}</span>
              </button>
            );
          })}
        </div>

        {visibleExtra.length > 0 && (
          <>
            <p className="studio-rail-label" style={{ marginTop: 14 }}>
              More Pages
            </p>
            <div className="studio-page-list">
              {visibleExtra.map((p) => {
                const count =
                  getLivePageItemCount(p.key, liveCms) + (sectionsByPage[p.key] ?? []).length;
                return (
                  <button
                    key={p.key}
                    type="button"
                    className={`studio-page-item ${activeKey === p.key ? "is-active" : ""}`}
                    onClick={() => selectPageTab(p.key)}
                  >
                    <span>{p.title}</span>
                    <span className="studio-count">{count}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </aside>

      {/* Focused Right Page Canvas */}
      <div className="studio-canvas">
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

        <section className="overview-panel management-panel studio-topbar-card">
          <div>
            <p className="eyebrow">EDITING WEBSITE ROUTE: {activeSeo?.routePath ?? `/${activeKey}`}</p>
            <h2 style={{ margin: "2px 0 4px" }}>{activeSeo?.label ?? activeKey.toUpperCase()}</h2>
            <p className="muted-note">
              Click <strong>+ Add Section</strong> to add a new block, drag rows to reorder,
              or open Search &amp; SEO settings.
            </p>
          </div>
          <div className="actions">
            {capabilities.canSeo && (
              <button
                type="button"
                className={seoOpen ? "is-active-outline" : ""}
                onClick={() => setSeoOpen((v) => !v)}
              >
                {seoOpen ? "Close SEO Settings" : "Search & SEO Settings"}
              </button>
            )}
            {capabilities.canCreate && (
              <button type="button" disabled={busy} onClick={() => openNewSectionForm("TITLE_DESC_IMAGE")}>
                + Add Section
              </button>
            )}
          </div>
        </section>

        {/* Collapsible SEO Drawer */}
        {seoOpen && activeSeo && (
          <section className="overview-panel management-panel">
            <div className="cms-modal-head">
              <div>
                <h3 style={{ margin: 0 }}>Search Engine &amp; Social Share Settings</h3>
                <p className="muted-note">Controls Google search title, summary, and link preview image.</p>
              </div>
              <button type="button" onClick={() => setSeoOpen(false)}>
                Close
              </button>
            </div>
            <form className="form-stack" onSubmit={saveSeo}>
              <fieldset disabled={busy || !capabilities.canSeo}>
                <div className="cms-form-grid">
                  <label>
                    Page Title for Google ({activeSeo.metaTitle.length}/120) *
                    <input
                      required
                      minLength={3}
                      maxLength={120}
                      value={activeSeo.metaTitle}
                      onChange={(e) => updateSeoField("metaTitle", e.target.value)}
                    />
                  </label>
                  <label>
                    Canonical Path
                    <input
                      maxLength={300}
                      value={activeSeo.canonicalPath ?? ""}
                      onChange={(e) => updateSeoField("canonicalPath", e.target.value)}
                      placeholder={activeSeo.routePath}
                    />
                  </label>
                  <label className="full-span">
                    Search Summary Description ({activeSeo.metaDescription.length}/320) *
                    <textarea
                      required
                      rows={3}
                      minLength={10}
                      maxLength={320}
                      value={activeSeo.metaDescription}
                      onChange={(e) => updateSeoField("metaDescription", e.target.value)}
                    />
                  </label>
                  <label>
                    Social Share Title
                    <input
                      maxLength={120}
                      value={activeSeo.ogTitle ?? ""}
                      onChange={(e) => updateSeoField("ogTitle", e.target.value)}
                    />
                  </label>
                  <label>
                    Search Keywords (comma-separated)
                    <input
                      maxLength={300}
                      value={activeSeo.keywords ?? ""}
                      onChange={(e) => updateSeoField("keywords", e.target.value)}
                    />
                  </label>
                  <CmsImageField
                    label="Social Preview Image (optional)"
                    value={activeSeo.ogImageUrl ?? ""}
                    disabled={busy || !capabilities.canSeo}
                    spec={CMS_IMAGE_SPECS.hero}
                    onChange={(val) => updateSeoField("ogImageUrl", val)}
                  />
                  <label className="checkbox-inline full-span">
                    <input
                      type="checkbox"
                      checked={Boolean(activeSeo.noIndex)}
                      onChange={(e) => updateSeoField("noIndex", e.target.checked)}
                    />
                    Hide this page from public search engines (noindex)
                  </label>
                </div>
                <div className="actions" style={{ marginTop: 14 }}>
                  <button type="submit">{busy ? "Saving SEO…" : "Save SEO Settings"}</button>
                </div>
              </fieldset>
            </form>
          </section>
        )}

        {/* Section Builder Form */}
        {formOpen && (
          <section className="overview-panel management-panel cms-section-editor">
            <div className="cms-modal-head">
              <div>
                <p className="eyebrow">{editingId ? "EDIT SECTION" : "NEW WEBSITE SECTION"}</p>
                <h3 style={{ margin: 0 }}>
                  {editingId ? title || "Edit Section" : `Add Block to ${activeSeo?.label ?? activeKey}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setEditingId(null);
                }}
              >
                Cancel
              </button>
            </div>

            <div style={{ marginBottom: 16 }}>
              <p style={{ fontWeight: 700, fontSize: 13, margin: "0 0 8px" }}>
                1. Choose Section Layout Style
              </p>
              <div className="studio-preset-grid">
                {SECTION_PRESETS.map((preset) => (
                  <button
                    key={preset.type}
                    type="button"
                    disabled={busy}
                    className={`studio-preset-card ${sectionType === preset.type ? "is-selected" : ""}`}
                    onClick={() => setSectionType(preset.type)}
                  >
                    <strong>{preset.friendlyName}</strong>
                    <span>{preset.shortDesc}</span>
                  </button>
                ))}
              </div>
            </div>

            <p style={{ fontWeight: 700, fontSize: 13, margin: "0 0 10px" }}>
              2. Fill in Content &amp; Visuals
            </p>
            <div className="cms-form-grid">
              <label>
                Main Heading *
                <input
                  required
                  minLength={2}
                  maxLength={160}
                  disabled={busy}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Precision Soil & Feed Testing"
                />
              </label>

              <label>
                Short Tag / Eyebrow (optional)
                <input
                  maxLength={260}
                  disabled={busy}
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Trusted NABL-aligned protocols"
                />
              </label>

              {(sectionType === "TITLE_DESC_IMAGE" || sectionType === "TEXT_IMAGE_SPLIT") && (
                <label>
                  Photo Position
                  <select
                    value={layoutVariant}
                    disabled={busy}
                    onChange={(e) => setLayoutVariant(e.target.value)}
                  >
                    <option value="IMAGE_RIGHT">Text Left · Photo Right</option>
                    <option value="IMAGE_LEFT">Photo Left · Text Right</option>
                    <option value="CENTERED">Centered Stack</option>
                  </select>
                </label>
              )}

              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={isEnabled}
                  disabled={busy}
                  onChange={(e) => setIsEnabled(e.target.checked)}
                />
                Visible on website when published
              </label>

              {activePreset.supportsDescription && (
                <label className="full-span">
                  Body Copy / Description
                  <textarea
                    rows={4}
                    maxLength={4000}
                    disabled={busy}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Write clear plain text paragraphs for visitors."
                  />
                </label>
              )}

              {activePreset.supportsCta && (
                <>
                  <label>
                    Button Label (optional)
                    <input
                      maxLength={60}
                      disabled={busy}
                      value={ctaLabel}
                      onChange={(e) => setCtaLabel(e.target.value)}
                      placeholder="Explore Services"
                    />
                  </label>
                  <label>
                    Button Destination Link
                    <input
                      maxLength={300}
                      disabled={busy}
                      value={ctaHref}
                      onChange={(e) => setCtaHref(e.target.value)}
                      placeholder="/services"
                    />
                  </label>
                </>
              )}

              {!activePreset.usesItems && (
                <>
                  <CmsImageField
                    label={`Section Photo ${activePreset.requiresImage ? "* (Required)" : "(Optional)"}`}
                    value={imageUrl}
                    onChange={setImageUrl}
                    required={activePreset.requiresImage}
                    disabled={busy || (!capabilities.canUpload && !capabilities.canEdit)}
                    spec={
                      sectionType === "BANNER_CTA"
                        ? CMS_IMAGE_SPECS.promoBanner
                        : CMS_IMAGE_SPECS.card
                    }
                  />
                  <label className="full-span">
                    Photo Description (Alt Text) {activePreset.requiresImage || imageUrl ? "*" : ""}
                    <input
                      maxLength={180}
                      disabled={busy}
                      required={activePreset.requiresImage || Boolean(imageUrl)}
                      value={imageAlt}
                      onChange={(e) => setImageAlt(e.target.value)}
                      placeholder="Lab technician inspecting soil samples"
                    />
                  </label>
                </>
              )}

              {activePreset.usesItems && (
                <div className="full-span cms-items-editor">
                  <div className="cms-modal-head">
                    <strong>
                      {sectionType === "IMAGE_GALLERY" ? "Gallery Photos" : "Cards"} ({items.length})
                    </strong>
                    <button
                      type="button"
                      disabled={busy || items.length >= 16}
                      onClick={() => setItems((prev) => [...prev, emptyItem()])}
                    >
                      + Add Item
                    </button>
                  </div>

                  {items.map((item, idx) => (
                    <div className="cms-item-box" key={idx}>
                      <div className="cms-modal-head">
                        <strong>Item #{idx + 1}</strong>
                        {items.length > 1 && (
                          <button
                            type="button"
                            className="btn-danger"
                            disabled={busy}
                            onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <div className="cms-form-grid">
                        <label>
                          {sectionType === "IMAGE_GALLERY" ? "Photo Caption" : "Card Title *"}
                          <input
                            maxLength={140}
                            value={item.title}
                            onChange={(e) => {
                              const val = e.target.value;
                              setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, title: val } : it)));
                            }}
                          />
                        </label>
                        {sectionType !== "IMAGE_GALLERY" && (
                          <label>
                            Small Tag / Badge
                            <input
                              maxLength={40}
                              value={item.badge}
                              onChange={(e) => {
                                const val = e.target.value;
                                setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, badge: val } : it)));
                              }}
                              placeholder="24H REPORT"
                            />
                          </label>
                        )}
                        <label className="full-span">
                          Description
                          <textarea
                            rows={2}
                            maxLength={400}
                            value={item.description}
                            onChange={(e) => {
                              const val = e.target.value;
                              setItems((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, description: val } : it)),
                              );
                            }}
                          />
                        </label>
                        <CmsImageField
                          label={sectionType === "IMAGE_GALLERY" ? "Photo *" : "Card Image (optional)"}
                          value={item.imageUrl}
                          required={sectionType === "IMAGE_GALLERY"}
                          disabled={busy}
                          spec={CMS_IMAGE_SPECS.card}
                          onChange={(val) =>
                            setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, imageUrl: val } : it)))
                          }
                        />
                        <label className="full-span">
                          Photo Alt Text {sectionType === "IMAGE_GALLERY" || item.imageUrl ? "*" : ""}
                          <input
                            maxLength={180}
                            value={item.imageAlt}
                            onChange={(e) => {
                              const val = e.target.value;
                              setItems((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, imageAlt: val } : it)),
                              );
                            }}
                            placeholder="Brief description of this image"
                          />
                        </label>
                        {sectionType === "SERVICE_CARDS" && (
                          <>
                            <label>
                              Card Button Label
                              <input
                                maxLength={60}
                                value={item.ctaLabel}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setItems((prev) =>
                                    prev.map((it, i) => (i === idx ? { ...it, ctaLabel: val } : it)),
                                  );
                                }}
                                placeholder="View Service"
                              />
                            </label>
                            <label>
                              Card Link
                              <input
                                maxLength={240}
                                value={item.ctaHref}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setItems((prev) =>
                                    prev.map((it, i) => (i === idx ? { ...it, ctaHref: val } : it)),
                                  );
                                }}
                                placeholder="/services"
                              />
                            </label>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="cms-publish-bar" style={{ marginTop: 16 }}>
              <span className="muted-note">
                Save as Draft first to preview internally, or Publish Live immediately.
              </span>
              <div className="actions">
                {(capabilities.canCreate || capabilities.canEdit) && (
                  <button type="button" disabled={busy} onClick={() => void submitSection(false)}>
                    {busy ? "Saving…" : "Save Draft"}
                  </button>
                )}
                {capabilities.canPublish && (
                  <button type="button" disabled={busy} onClick={() => void submitSection(true)}>
                    {busy ? "Publishing…" : "Save & Publish Live"}
                  </button>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Live Website Content & Banners Panel */}
        <CmsLivePagePanel
          key={activeKey}
          pageKey={activeKey}
          live={liveCms}
          canManage={canManageCoreCms}
        />

        {/* Friendly Visual Section Cards */}
        <section className="overview-panel management-panel">
          <div className="cms-modal-head" style={{ marginBottom: 14 }}>
            <div>
              <h3 style={{ margin: 0 }}>
                Custom Sections Added to {activeSeo?.label ?? activeKey} ({currentSections.length})
              </h3>
              <p className="muted-note">
                Drag blocks to change order on the website, preview drafts, or publish updates.
              </p>
            </div>
          </div>

          {currentSections.length === 0 ? (
            <div className="studio-empty">
              <p>
                No custom sections added to <strong>{activeSeo?.label ?? activeKey}</strong> yet.
              </p>
              {capabilities.canCreate && (
                <button type="button" onClick={() => openNewSectionForm("TITLE_DESC_IMAGE")}>
                  + Create Your First Section
                </button>
              )}
            </div>
          ) : (
            <div className="studio-block-list">
              {currentSections.map((sec, index) => {
                const preset = SECTION_PRESETS.find((p) => p.type === sec.sectionType);
                return (
                  <article
                    key={sec.id}
                    className="studio-block-card"
                    draggable={capabilities.canEdit}
                    onDragStart={() => setDraggedId(sec.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropOn(sec.id)}
                  >
                    <div className="studio-block-thumb">
                      {sec.imageUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img src={sec.imageUrl} alt={sec.imageAlt ?? sec.title} />
                      ) : (
                        <span>#{index + 1}</span>
                      )}
                    </div>

                    <div className="studio-block-body">
                      <div className="studio-block-tags">
                        <span className="studio-type-tag">{preset?.friendlyName ?? sec.sectionType}</span>
                        <StatusBadge status={sec.status} />
                        {!sec.isEnabled && <StatusBadge status="HIDDEN" />}
                      </div>
                      <strong>{sec.title}</strong>
                      {sec.subtitle && <small>{sec.subtitle}</small>}
                    </div>

                    <div className="table-actions">
                      {capabilities.canEdit && (
                        <>
                          <button
                            type="button"
                            disabled={busy || index === 0}
                            onClick={() => moveSection(index, -1)}
                            title="Move up"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            disabled={busy || index === currentSections.length - 1}
                            onClick={() => moveSection(index, 1)}
                            title="Move down"
                          >
                            ↓
                          </button>
                        </>
                      )}
                      <button type="button" onClick={() => setPreviewSection(sec)}>
                        <span>Preview</span>
                      </button>
                      {capabilities.canEdit && (
                        <button type="button" disabled={busy} onClick={() => openEditSectionForm(sec)}>
                          <Icon name="edit" className="btn-icon" />
                          <span>Edit</span>
                        </button>
                      )}
                      {capabilities.canEdit && (
                        <button type="button" disabled={busy} onClick={() => void toggleEnabled(sec)}>
                          <Icon name="power" className="btn-icon" />
                          <span>{sec.isEnabled ? "Hide" : "Show"}</span>
                        </button>
                      )}
                      {capabilities.canPublish && (
                        <button type="button" disabled={busy} onClick={() => void publishSection(sec)}>
                          <Icon name="check" className="btn-icon" />
                          <span>Publish</span>
                        </button>
                      )}
                      {capabilities.canDelete &&
                        (confirmDeleteId === sec.id ? (
                          <>
                            <button
                              type="button"
                              className="btn-danger"
                              disabled={busy}
                              onClick={() => void deleteSection(sec.id)}
                            >
                              <Icon name="trash" className="btn-icon" />
                              <span>Confirm</span>
                            </button>
                            <button type="button" onClick={() => setConfirmDeleteId(null)}>
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="btn-danger"
                            disabled={busy}
                            onClick={() => setConfirmDeleteId(sec.id)}
                          >
                            <Icon name="trash" className="btn-icon" />
                            <span>Delete</span>
                          </button>
                        ))}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Preview Modal */}
      {previewSection && (
        <div className="cms-modal-backdrop" role="dialog" aria-modal="true">
          <div className="cms-modal-card">
            <div className="cms-modal-head">
              <div>
                <p className="eyebrow">
                  LIVE PREVIEW · {previewSection.status}
                </p>
                <h3>{previewSection.title}</h3>
              </div>
              <button type="button" onClick={() => setPreviewSection(null)}>
                Close Preview
              </button>
            </div>
            <div className="cms-preview-box">
              {previewSection.subtitle && <p className="cms-preview-sub">{previewSection.subtitle}</p>}
              {previewSection.imageUrl && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={previewSection.imageUrl}
                  alt={previewSection.imageAlt ?? previewSection.title}
                  className="cms-preview-img"
                />
              )}
              {previewSection.description && (
                <p style={{ whiteSpace: "pre-line", marginTop: 10 }}>{previewSection.description}</p>
              )}
              {Array.isArray(previewSection.items) && previewSection.items.length > 0 && (
                <div className="cms-preview-grid">
                  {normalizeItems(previewSection.items).map((it, i) => (
                    <div className="cms-preview-card" key={i}>
                      {it.imageUrl && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img src={it.imageUrl} alt={it.imageAlt || it.title} />
                      )}
                      {it.badge && <small className="cms-preview-badge">{it.badge}</small>}
                      {it.title && <strong>{it.title}</strong>}
                      {it.description && <p>{it.description}</p>}
                    </div>
                  ))}
                </div>
              )}
              {previewSection.ctaLabel && (
                <div style={{ marginTop: 12 }}>
                  <span className="btn-link">{previewSection.ctaLabel}</span>{" "}
                  <small className="muted-note">→ {previewSection.ctaHref}</small>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
