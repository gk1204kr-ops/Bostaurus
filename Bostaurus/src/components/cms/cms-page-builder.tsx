"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CmsImageField, CMS_IMAGE_SPECS } from "./cms-image-field";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/components/ui/data-table";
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

const SECTION_TYPE_META: Array<{
  type: BuilderSectionType;
  label: string;
  hint: string;
  requiresImage: boolean;
  usesItems: boolean;
  supportsCta: boolean;
  supportsDescription: boolean;
}> = [
  {
    type: "TITLE_IMAGE",
    label: "Title & Image",
    hint: "Bold heading paired with a mandatory spotlight visual.",
    requiresImage: true,
    usesItems: false,
    supportsCta: false,
    supportsDescription: false,
  },
  {
    type: "TITLE_DESC_IMAGE",
    label: "Title, Description & Image",
    hint: "Structured story block with heading, subtitle, copy, and mandatory image.",
    requiresImage: true,
    usesItems: false,
    supportsCta: true,
    supportsDescription: true,
  },
  {
    type: "BANNER_CTA",
    label: "Banner with Heading, Subtitle & CTA",
    hint: "Full-width promotional or announcement banner with action button & mandatory image.",
    requiresImage: true,
    usesItems: false,
    supportsCta: true,
    supportsDescription: true,
  },
  {
    type: "TEXT_IMAGE_SPLIT",
    label: "Text & Image Split Layout",
    hint: "Two-column layout (Image Left or Image Right) with copy, CTA & mandatory image.",
    requiresImage: true,
    usesItems: false,
    supportsCta: true,
    supportsDescription: true,
  },
  {
    type: "IMAGE_GALLERY",
    label: "Image Gallery",
    hint: "Responsive visual gallery of laboratory, facility, or field photos.",
    requiresImage: false,
    usesItems: true,
    supportsCta: false,
    supportsDescription: false,
  },
  {
    type: "SERVICE_CARDS",
    label: "Service Cards Grid",
    hint: "Multi-card showcase linking visitors to tests, packages, or workflows.",
    requiresImage: false,
    usesItems: true,
    supportsCta: true,
    supportsDescription: true,
  },
  {
    type: "FEATURE_GRID",
    label: "Feature Highlights Grid",
    hint: "Highlight accredited standards, equipment capabilities, or key benefits.",
    requiresImage: false,
    usesItems: true,
    supportsCta: false,
    supportsDescription: true,
  },
  {
    type: "CUSTOM_CONTENT",
    label: "Custom Content Section",
    hint: "Flexible structured section with heading, body text, optional photo, and CTA.",
    requiresImage: false,
    usesItems: false,
    supportsCta: true,
    supportsDescription: true,
  },
];

const PRIMARY_TABS: Array<{ key: string; tabTitle: string }> = [
  { key: "home", tabTitle: "Home Page CMS" },
  { key: "about", tabTitle: "About Us Page CMS" },
  { key: "services", tabTitle: "Services Page CMS" },
  { key: "contact", tabTitle: "Contact Us Page CMS" },
];

const OTHER_PAGE_KEYS = [
  { key: "sectors", label: "Sectors We Serve (/sectors)" },
  { key: "certifications", label: "Certifications (/certifications)" },
  { key: "blog", label: "Blog (/blog)" },
  { key: "news", label: "News (/news)" },
  { key: "resources", label: "Resources (/resources)" },
  { key: "faq", label: "FAQs (/faq)" },
  { key: "privacy", label: "Privacy Policy (/privacy)" },
  { key: "terms", label: "Terms & Conditions (/terms)" },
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
}: {
  allowedKeys: string[];
  configs: Record<string, BuilderPageConfig>;
  sectionsByPage: Record<string, BuilderPageSection[]>;
  capabilities: BuilderCapabilities;
}) {
  const router = useRouter();
  const visiblePrimary = PRIMARY_TABS.filter((t) => allowedKeys.includes(t.key));
  const visibleOther = OTHER_PAGE_KEYS.filter((t) => allowedKeys.includes(t.key));
  const defaultKey = visiblePrimary[0]?.key ?? visibleOther[0]?.key ?? allowedKeys[0] ?? "home";

  const [activeKey, setActiveKey] = useState<string>(defaultKey);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [previewSection, setPreviewSection] = useState<BuilderPageSection | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);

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

  // Per-page SEO state (initialized from active page on tab switch)
  const currentConfig = configs[activeKey];
  const [seoDraft, setSeoDraft] = useState<Record<string, BuilderPageConfig>>(() => configs);
  const activeSeo = seoDraft[activeKey] ?? currentConfig;

  const currentSections = sectionsByPage[activeKey] ?? [];
  const activeMeta = SECTION_TYPE_META.find((m) => m.type === sectionType) ?? SECTION_TYPE_META[1];
  const isOtherTabActive = visibleOther.some((o) => o.key === activeKey);

  function selectPageTab(key: string) {
    setActiveKey(key);
    setFormOpen(false);
    setEditingId(null);
    setConfirmDeleteId(null);
    setStatusMsg("");
    setErrorMsg("");
  }

  function openNewSectionForm() {
    setEditingId(null);
    setSectionType("TITLE_DESC_IMAGE");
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
    if (title.trim().length < 2) return "Section title must be at least 2 characters.";
    if (activeMeta.requiresImage && !imageUrl.trim()) {
      return "This section structure requires an uploaded image or valid image URL.";
    }
    if ((activeMeta.requiresImage || imageUrl.trim()) && !imageAlt.trim()) {
      return "Please provide descriptive alt text for the image (required for SEO & accessibility).";
    }
    if (sectionType === "BANNER_CTA" && ((ctaLabel.trim() && !ctaHref.trim()) || (!ctaLabel.trim() && ctaHref.trim()))) {
      return "Banner CTA requires both CTA button label and target link.";
    }
    if (sectionType === "IMAGE_GALLERY") {
      if (items.length === 0) return "Add at least one gallery image item.";
      if (items.some((i) => !i.imageUrl.trim() || !i.imageAlt.trim())) {
        return "Every gallery image requires both an image URL/upload and alt text.";
      }
    }
    if (sectionType === "SERVICE_CARDS" || sectionType === "FEATURE_GRID") {
      if (items.length === 0) return "Add at least one card item.";
      if (items.some((i) => !i.title.trim())) return "Every card item requires a title.";
      if (items.some((i) => i.imageUrl.trim() && !i.imageAlt.trim())) {
        return "Any card item with an image must also include alt text.";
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

    const cleanItems = activeMeta.usesItems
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
      setStatusMsg(publishNow ? "Section saved & published live." : "Section saved as draft.");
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
      setStatusMsg(sec.isEnabled ? "Section hidden on website." : "Section enabled.");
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
      setStatusMsg(`Published "${sec.title}" to live website.`);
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
      setStatusMsg("Section deleted.");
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
      setStatusMsg("Section order updated.");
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
      setStatusMsg(`SEO metadata saved for ${activeSeo.label}.`);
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
        <p className="muted-note">You do not have permission to view or edit any website CMS pages.</p>
      </section>
    );
  }

  return (
    <div className="cms-builder-root">
      {/* Page-specific CMS Tabs */}
      <div className="cms-tabs" role="tablist" aria-label="Website Page CMS Tabs">
        {visiblePrimary.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={activeKey === t.key}
            className={`cms-tab-btn ${activeKey === t.key ? "is-active" : ""}`}
            onClick={() => selectPageTab(t.key)}
          >
            {t.tabTitle} ({(sectionsByPage[t.key] ?? []).length})
          </button>
        ))}
        {visibleOther.length > 0 && (
          <button
            type="button"
            role="tab"
            aria-selected={isOtherTabActive}
            className={`cms-tab-btn ${isOtherTabActive ? "is-active" : ""}`}
            onClick={() => selectPageTab(isOtherTabActive ? activeKey : visibleOther[0].key)}
          >
            Other Website Pages ({visibleOther.length})
          </button>
        )}
      </div>

      {isOtherTabActive && visibleOther.length > 0 && (
        <div className="cms-subpage-pills">
          {visibleOther.map((p) => (
            <button
              key={p.key}
              type="button"
              className={`cms-pill-btn ${activeKey === p.key ? "is-active" : ""}`}
              onClick={() => selectPageTab(p.key)}
            >
              {p.label} ({(sectionsByPage[p.key] ?? []).length})
            </button>
          ))}
        </div>
      )}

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

      {/* Active Page Header & Add Section CTA */}
      <section className="overview-panel cms-builder-header">
        <div>
          <p className="eyebrow">PAGE ROUTE: {activeSeo?.routePath ?? `/${activeKey}`}</p>
          <h2>{activeSeo?.label ?? activeKey.toUpperCase()} — Dynamic Sections</h2>
          <p className="muted-note">
            Add, reorder (drag row or click arrows), preview, enable/disable, save as draft, or
            publish sections live onto the public website.
          </p>
        </div>
        <div className="actions">
          {capabilities.canCreate && (
            <button type="button" disabled={busy} onClick={openNewSectionForm}>
              + Add Section
            </button>
          )}
        </div>
      </section>

      {/* Dynamic Section Builder Modal / Panel */}
      {formOpen && (
        <section className="overview-panel management-panel cms-section-editor">
          <div className="cms-modal-head">
            <h3>{editingId ? "Edit Section" : `Add New Section to ${activeSeo?.label ?? activeKey}`}</h3>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
              }}
            >
              Close
            </button>
          </div>

          <div className="cms-form-grid">
            <label className="full-span">
              Section Structure Type *
              <select
                value={sectionType}
                disabled={busy}
                onChange={(e) => setSectionType(e.target.value as BuilderSectionType)}
              >
                {SECTION_TYPE_META.map((m) => (
                  <option key={m.type} value={m.type}>
                    {m.label} — {m.hint}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Section Title *
              <input
                required
                minLength={2}
                maxLength={160}
                disabled={busy}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Precision Feed & Soil Diagnostics"
              />
            </label>

            <label>
              Subtitle (optional)
              <input
                maxLength={260}
                disabled={busy}
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Trusted NABL-aligned protocols for farms and cooperatives"
              />
            </label>

            {(sectionType === "TITLE_DESC_IMAGE" || sectionType === "TEXT_IMAGE_SPLIT") && (
              <label>
                Layout Alignment
                <select
                  value={layoutVariant}
                  disabled={busy}
                  onChange={(e) => setLayoutVariant(e.target.value)}
                >
                  <option value="IMAGE_RIGHT">Text Left / Image Right</option>
                  <option value="IMAGE_LEFT">Image Left / Text Right</option>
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
              Section Enabled (visible when published)
            </label>

            {activeMeta.supportsDescription && (
              <label className="full-span">
                Section Description / Body Copy
                <textarea
                  rows={4}
                  maxLength={4000}
                  disabled={busy}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Write clear plain text paragraphs for this section (scripts or raw HTML tags are blocked)."
                />
              </label>
            )}

            {activeMeta.supportsCta && (
              <>
                <label>
                  CTA Button Label {sectionType === "BANNER_CTA" ? "(if linking)" : "(optional)"}
                  <input
                    maxLength={60}
                    disabled={busy}
                    value={ctaLabel}
                    onChange={(e) => setCtaLabel(e.target.value)}
                    placeholder="Explore Services"
                  />
                </label>
                <label>
                  CTA Target Link (https:// or /path)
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

            {!activeMeta.usesItems && (
              <>
                <CmsImageField
                  label={`Section Image ${activeMeta.requiresImage ? "* (Mandatory)" : "(Optional)"}`}
                  value={imageUrl}
                  onChange={setImageUrl}
                  required={activeMeta.requiresImage}
                  disabled={busy || (!capabilities.canUpload && !capabilities.canEdit)}
                  spec={
                    sectionType === "BANNER_CTA"
                      ? CMS_IMAGE_SPECS.promoBanner
                      : CMS_IMAGE_SPECS.card
                  }
                />
                <label className="full-span">
                  Image Alt Text {activeMeta.requiresImage || imageUrl ? "* (Required for SEO)" : ""}
                  <input
                    maxLength={180}
                    disabled={busy}
                    required={activeMeta.requiresImage || Boolean(imageUrl)}
                    value={imageAlt}
                    onChange={(e) => setImageAlt(e.target.value)}
                    placeholder="Agronomist reviewing soil nutrition analysis in Bostaurus Lab"
                  />
                </label>
              </>
            )}

            {activeMeta.usesItems && (
              <div className="full-span cms-items-editor">
                <div className="cms-modal-head">
                  <strong>
                    {sectionType === "IMAGE_GALLERY" ? "Gallery Images" : "Section Cards"} ({items.length})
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
                        {sectionType === "IMAGE_GALLERY" ? "Caption / Title (optional)" : "Card Title *"}
                        <input
                          maxLength={140}
                          value={item.title}
                          onChange={(e) => {
                            const val = e.target.value;
                            setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, title: val } : it)));
                          }}
                          placeholder="Water Potability Screening"
                        />
                      </label>
                      {sectionType !== "IMAGE_GALLERY" && (
                        <label>
                          Badge / Tag (optional)
                          <input
                            maxLength={40}
                            value={item.badge}
                            onChange={(e) => {
                              const val = e.target.value;
                              setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, badge: val } : it)));
                            }}
                            placeholder="24H TAT"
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
                        label={sectionType === "IMAGE_GALLERY" ? "Gallery Image *" : "Card Image (optional)"}
                        value={item.imageUrl}
                        required={sectionType === "IMAGE_GALLERY"}
                        disabled={busy}
                        spec={CMS_IMAGE_SPECS.card}
                        onChange={(val) =>
                          setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, imageUrl: val } : it)))
                        }
                      />
                      <label className="full-span">
                        Image Alt Text {sectionType === "IMAGE_GALLERY" || item.imageUrl ? "*" : ""}
                        <input
                          maxLength={180}
                          value={item.imageAlt}
                          onChange={(e) => {
                            const val = e.target.value;
                            setItems((prev) =>
                              prev.map((it, i) => (i === idx ? { ...it, imageAlt: val } : it)),
                            );
                          }}
                          placeholder="Descriptive image alt text for SEO"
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
                              placeholder="Book Test"
                            />
                          </label>
                          <label>
                            Card Link (/path or https://)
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
              Save as Draft to review internally first, or Save &amp; Publish to make this section live.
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

      {/* Sections DataTable with Drag & Up/Down Reorder, Preview, Draft/Publish & Delete */}
      <section className="overview-panel management-panel">
        <DataTable
          title={`${activeSeo?.label ?? activeKey} — Configured Sections`}
          subtitle="Drag rows or use Up/Down arrows to reorder sections on the website. Changes publish only when you Publish."
          columns={[
            { key: "order", label: "Order" },
            { key: "preview", label: "Visual", filter: "none" },
            { key: "title", label: "Section Title" },
            {
              key: "type",
              label: "Type",
              filter: "select",
              filterOptions: SECTION_TYPE_META.map((m) => m.type),
            },
            {
              key: "status",
              label: "State",
              filter: "select",
              filterOptions: ["PUBLISHED", "DRAFT"],
            },
            { key: "actions", label: "Actions", filter: "none" },
          ] as DataTableColumn[]}
          rows={currentSections.map((sec, index): DataTableRow => ({
            id: sec.id,
            cells: [
              <div
                key="ord"
                draggable={capabilities.canEdit}
                onDragStart={() => setDraggedId(sec.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropOn(sec.id)}
                className="cms-order-controls"
                title="Drag to reorder"
              >
                <strong>#{index + 1}</strong>
                {capabilities.canEdit && (
                  <div className="table-actions">
                    <button
                      type="button"
                      disabled={busy || index === 0}
                      onClick={() => moveSection(index, -1)}
                      aria-label="Move up"
                    >
                      Up
                    </button>
                    <button
                      type="button"
                      disabled={busy || index === currentSections.length - 1}
                      onClick={() => moveSection(index, 1)}
                      aria-label="Move down"
                    >
                      Down
                    </button>
                  </div>
                )}
              </div>,
              sec.imageUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  key="img"
                  src={sec.imageUrl}
                  alt={sec.imageAlt ?? sec.title}
                  className="cms-table-thumb"
                />
              ) : (
                <span key="img" className="muted-note">
                  {Array.isArray(sec.items) && sec.items.length > 0
                    ? `${sec.items.length} items`
                    : "Text block"}
                </span>
              ),
              <div key="t">
                <strong>{sec.title}</strong>
                {sec.subtitle && <small>{sec.subtitle}</small>}
                {!sec.isEnabled && <small style={{ color: "var(--danger)" }}>Hidden (Disabled)</small>}
              </div>,
              <code key="tp">{sec.sectionType}</code>,
              <StatusBadge key="st" status={sec.status} />,
              <div key="act" className="table-actions">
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
                    <span>{sec.isEnabled ? "Disable" : "Enable"}</span>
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
              </div>,
            ],
            filterValues: [
              String(index + 1),
              "",
              `${sec.title} ${sec.subtitle ?? ""}`,
              sec.sectionType,
              sec.status,
              "",
            ],
            sortValues: [index + 1, 0, sec.title, sec.sectionType, sec.status, 0],
          }))}
          searchPlaceholder="Search sections on this page…"
          emptyMessage="No dynamic sections added to this page yet. Click '+ Add Section' above."
        />
      </section>

      {/* Per-Page SEO Configuration Panel */}
      {activeSeo && (
        <section className="overview-panel management-panel">
          <h2>SEO Metadata — {activeSeo.label}</h2>
          <p className="muted-note">
            Dynamically controls HTML &lt;title&gt;, meta description, canonical URL, Open Graph tags,
            and search indexing rules for <code>{activeSeo.routePath}</code>.
          </p>
          <form className="form-stack" onSubmit={saveSeo}>
            <fieldset disabled={busy || !capabilities.canSeo}>
              <div className="cms-form-grid">
                <label>
                  SEO Meta Title ({activeSeo.metaTitle.length}/120) *
                  <input
                    required
                    minLength={3}
                    maxLength={120}
                    value={activeSeo.metaTitle}
                    onChange={(e) => updateSeoField("metaTitle", e.target.value)}
                  />
                </label>
                <label>
                  Canonical URL Path
                  <input
                    maxLength={300}
                    value={activeSeo.canonicalPath ?? ""}
                    onChange={(e) => updateSeoField("canonicalPath", e.target.value)}
                    placeholder={activeSeo.routePath}
                  />
                </label>
                <label className="full-span">
                  Meta Description ({activeSeo.metaDescription.length}/320) *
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
                  Open Graph Title (Social Share)
                  <input
                    maxLength={120}
                    value={activeSeo.ogTitle ?? ""}
                    onChange={(e) => updateSeoField("ogTitle", e.target.value)}
                  />
                </label>
                <label>
                  Keywords (comma-separated)
                  <input
                    maxLength={300}
                    value={activeSeo.keywords ?? ""}
                    onChange={(e) => updateSeoField("keywords", e.target.value)}
                    placeholder="soil testing, feed analysis, agricultural lab"
                  />
                </label>
                <label className="full-span">
                  Open Graph Description
                  <textarea
                    rows={2}
                    maxLength={320}
                    value={activeSeo.ogDescription ?? ""}
                    onChange={(e) => updateSeoField("ogDescription", e.target.value)}
                  />
                </label>
                <CmsImageField
                  label="Open Graph Social Sharing Image (optional)"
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
                  Instruct search engines not to index this page (noindex)
                </label>
              </div>
              {capabilities.canSeo && (
                <div className="actions" style={{ marginTop: 14 }}>
                  <button type="submit">{busy ? "Saving SEO…" : "Save & Publish Page SEO"}</button>
                </div>
              )}
            </fieldset>
          </form>
        </section>
      )}

      {/* Visual Section Preview Modal */}
      {previewSection && (
        <div className="cms-modal-backdrop" role="dialog" aria-modal="true">
          <div className="cms-modal-card">
            <div className="cms-modal-head">
              <div>
                <p className="eyebrow">
                  PREVIEW · {previewSection.sectionType} · {previewSection.status}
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
