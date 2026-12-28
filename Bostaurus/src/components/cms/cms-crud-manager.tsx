"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { StatusBadge } from "@/components/ui/status-badge";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/components/ui/data-table";
import { Icon } from "@/components/ui/icon";
import { extractApiErrorMessage, isValidHrefOrPath } from "@/lib/form-validation";
import { CmsImageField, CMS_IMAGE_SPECS } from "./cms-image-field";

export type CmsFieldDef = {
  name: string;
  label: string;
  type?: "text" | "textarea" | "number" | "checkbox" | "select" | "image";
  required?: boolean;
  options?: { value: string; label: string }[];
  fullSpan?: boolean;
  placeholder?: string;
  defaultValue?: string | number | boolean;
  helpText?: string;
  maxLength?: number;
  minLength?: number;
  min?: number;
  max?: number;
  step?: number;
  pattern?: string;
  title?: string;
};

export type CmsItemRecord = { id: string; [key: string]: unknown };

export type CmsTabConfig = {
  kind:
    | "banners"
    | "sections"
    | "sectors"
    | "blogs"
    | "news"
    | "resources"
    | "certifications"
    | "faqs";
  label: string;
  fields: CmsFieldDef[];
  columns: { key: string; label: string; filter?: "text" | "select" | "none" }[];
  items: CmsItemRecord[];
};

function toSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function CmsCrudManager({
  tabs,
  canManage,
}: {
  tabs: CmsTabConfig[];
  canManage: boolean;
}) {
  const [activeKind, setActiveKind] = useState(tabs[0].kind);
  const [editing, setEditing] = useState<CmsItemRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [slugValue, setSlugValue] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();

  const currentTab = tabs.find((t) => t.kind === activeKind) ?? tabs[0];
  const hasSlugField = currentTab.fields.some((f) => f.name === "slug");

  function startEdit(item: CmsItemRecord | null) {
    setEditing(item);
    setConfirmDeleteId(null);
    setError("");
    setMessage("");
    setSlugValue(String(item?.slug ?? ""));
    setSlugTouched(Boolean(item));
    const nextUrls: Record<string, string> = {};
    for (const f of currentTab.fields) {
      if (f.type === "image") {
        nextUrls[f.name] = String(item?.[f.name] ?? f.defaultValue ?? "");
      }
    }
    setImageUrls(nextUrls);
  }

  async function submitForm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const form = e.currentTarget;
      const fd = new FormData(form);
      const payload: Record<string, unknown> = {};
      for (const f of currentTab.fields) {
        if (f.type === "checkbox") {
          payload[f.name] = fd.get(f.name) === "on";
        } else if (f.type === "number") {
          payload[f.name] = Number(fd.get(f.name) || 0);
        } else if (f.type === "image") {
          payload[f.name] = imageUrls[f.name]?.trim() || String(fd.get(f.name) ?? "").trim() || null;
        } else if (f.name === "slug") {
          const val = slugValue.trim() || String(fd.get(f.name) ?? "").trim();
          payload[f.name] = val.length ? val : null;
        } else {
          const rawVal = String(fd.get(f.name) ?? "").trim();
          const val = rawVal.length
            ? rawVal
            : f.required && typeof f.defaultValue === "string"
              ? f.defaultValue
              : "";
          if (f.required && !val) {
            throw new Error(`${f.label} cannot be blank.`);
          }
          if (val && ["ctaHref", "downloadUrl", "documentUrl"].includes(f.name) && !isValidHrefOrPath(val)) {
            throw new Error(`${f.label}: Enter a valid https:// URL or /site-path.`);
          }
          payload[f.name] = val.length ? val : null;
        }
      }
      const url = editing
        ? `/api/v1/admin/cms/items/${editing.id}?kind=${currentTab.kind}`
        : `/api/v1/admin/cms/items?kind=${currentTab.kind}`;
      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(extractApiErrorMessage(body, "Unable to save CMS item."));
      setMessage(editing ? "✓ Updated and published." : "✓ Created and published.");
      setEditing(null);
      setImageUrls({});
      setSlugValue("");
      setSlugTouched(false);
      form.reset();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save CMS item.");
    } finally {
      setBusy(false);
    }
  }

  async function removeItem(id: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/v1/admin/cms/items/${id}?kind=${currentTab.kind}`, {
        method: "DELETE",
      });
      const body = await res.json();
      if (!res.ok) throw new Error(extractApiErrorMessage(body, "Unable to delete item."));
      setMessage("✓ Record deleted.");
      setConfirmDeleteId(null);
      if (editing?.id === id) setEditing(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete item.");
    } finally {
      setBusy(false);
    }
  }

  const tableColumns: DataTableColumn[] = [
    ...currentTab.columns.map((col) => {
      const isImage = col.key.toLowerCase().includes("image");
      const autoSelect =
        col.filter ??
        (isImage
          ? "none"
          : ["category", "targetSurface", "kind", "tabGroup", "fileType", "featuredOnHome"].includes(
                col.key,
              )
            ? "select"
            : "text");
      return {
        key: col.key,
        label: col.label,
        filter: autoSelect,
      };
    }),
    { key: "displayOrder", label: "Order", filter: "text" },
    { key: "status", label: "Status", filter: "select", filterOptions: ["Active", "Inactive"] },
    ...(canManage ? [{ key: "actions", label: "Actions", filter: "none" as const }] : []),
  ];

  const tableRows: DataTableRow[] = currentTab.items.map((item) => {
    const active = Boolean(item.isActive ?? item.isPublished ?? true);
    const cells: ReactNode[] = currentTab.columns.map((col) => {
      const val = item[col.key];
      if (col.key.toLowerCase().includes("image")) {
        return typeof val === "string" && val ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img className="catalogue-thumb" src={val} alt="" />
        ) : (
          <span className="catalogue-thumb-placeholder">No image</span>
        );
      }
      if (typeof val === "boolean") return val ? "Yes" : "No";
      const s = val === null || val === undefined || val === "" ? "—" : String(val);
      return s.length > 85 ? `${s.slice(0, 85)}…` : s;
    });
    const filterValues: string[] = currentTab.columns.map((col) => {
      const val = item[col.key];
      if (typeof val === "boolean") return val ? "Yes" : "No";
      return val === null || val === undefined ? "" : String(val);
    });
    const sortValues: (string | number)[] = currentTab.columns.map((col) => {
      const val = item[col.key];
      if (typeof val === "number") return val;
      if (typeof val === "boolean") return val ? 1 : 0;
      return val === null || val === undefined ? "" : String(val);
    });

    const orderNum = Number(item.displayOrder ?? 0);
    cells.push(String(orderNum), <StatusBadge status={active ? "ACTIVE" : "INACTIVE"} />);
    filterValues.push(String(orderNum), active ? "Active" : "Inactive");
    sortValues.push(orderNum, active ? "Active" : "Inactive");

    if (canManage) {
      const isConfirming = confirmDeleteId === String(item.id);
      cells.push(
        <div className="table-actions">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              startEdit(item);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            <Icon name="edit" className="btn-icon" />
            <span>Edit</span>
          </button>
          {isConfirming ? (
            <>
              <button
                type="button"
                className="btn-danger"
                disabled={busy}
                onClick={() => void removeItem(String(item.id))}
              >
                <Icon name="check" className="btn-icon" />
                <span>Confirm Delete</span>
              </button>
              <button type="button" disabled={busy} onClick={() => setConfirmDeleteId(null)}>
                <Icon name="close" className="btn-icon" />
                <span>Cancel</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn-danger"
              disabled={busy}
              onClick={() => setConfirmDeleteId(String(item.id))}
            >
              <Icon name="trash" className="btn-icon" />
              <span>Delete</span>
            </button>
          )}
        </div>,
      );
      filterValues.push("");
      sortValues.push("");
    }

    return {
      id: String(item.id),
      cells,
      filterValues,
      sortValues,
    };
  });

  const imageSpec =
    currentTab.kind === "banners" ? CMS_IMAGE_SPECS.promoBanner : CMS_IMAGE_SPECS.card;

  return (
    <>
      <div className="cms-tabs" role="tablist" aria-label="CMS content sections">
        {tabs.map((tab) => (
          <button
            key={tab.kind}
            type="button"
            role="tab"
            aria-selected={tab.kind === currentTab.kind}
            className={tab.kind === currentTab.kind ? "active" : ""}
            onClick={() => {
              setActiveKind(tab.kind);
              setEditing(null);
              setConfirmDeleteId(null);
              setImageUrls({});
              setSlugValue("");
              setSlugTouched(false);
              setError("");
              setMessage("");
            }}
          >
            {tab.label} ({tab.items.length})
          </button>
        ))}
      </div>

      {canManage && (
        <section className="overview-panel management-panel">
          <h2>{editing ? `Edit ${currentTab.label}` : `Add New ${currentTab.label}`}</h2>
          <p>
            Fill out the fields below and click <strong>Save</strong>. Changes publish straight to
            your website and mobile app.
          </p>
          <form key={`${currentTab.kind}:${editing?.id ?? "new"}`} onSubmit={submitForm}>
            <fieldset disabled={busy} className="cms-form-grid">
              {currentTab.fields.map((f) => {
                const rawVal = editing ? editing[f.name] : f.defaultValue;
                if (f.type === "checkbox") {
                  return (
                    <label key={f.name} className="checkbox-row">
                      <input
                        type="checkbox"
                        name={f.name}
                        defaultChecked={Boolean(rawVal ?? true)}
                      />
                      <span>{f.label}</span>
                    </label>
                  );
                }
                if (f.type === "select") {
                  return (
                    <label key={f.name} className={f.fullSpan ? "full-span" : ""}>
                      {f.label}
                      <select
                        name={f.name}
                        defaultValue={String(rawVal ?? f.options?.[0]?.value ?? "")}
                      >
                        {(f.options ?? []).map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  );
                }
                if (f.type === "textarea") {
                  return (
                    <label key={f.name} className="full-span">
                      {f.label}
                      <textarea
                        name={f.name}
                        required={f.required}
                        minLength={f.minLength}
                        maxLength={f.maxLength}
                        rows={4}
                        defaultValue={String(rawVal ?? "")}
                        placeholder={f.placeholder}
                      />
                    </label>
                  );
                }
                if (f.type === "image") {
                  const val = imageUrls[f.name] ?? String(rawVal ?? "");
                  return (
                    <CmsImageField
                      key={f.name}
                      label={f.label}
                      name={f.name}
                      value={val}
                      onChange={(next) => setImageUrls((prev) => ({ ...prev, [f.name]: next }))}
                      spec={imageSpec}
                      required={f.required}
                      disabled={busy}
                    />
                  );
                }
                if (f.name === "slug") {
                  return (
                    <label key={f.name} className={f.fullSpan ? "full-span" : ""}>
                      {f.label}
                      <input
                        name={f.name}
                        type="text"
                        required={f.required}
                        minLength={f.minLength ?? 2}
                        maxLength={f.maxLength ?? 160}
                        pattern={f.pattern ?? "[a-z0-9-]+"}
                        title={f.title ?? "Use lowercase letters, numbers, and hyphens only."}
                        value={slugValue}
                        onChange={(e) => {
                          setSlugTouched(true);
                          setSlugValue(e.target.value);
                        }}
                        placeholder={f.placeholder ?? "auto-generated-from-title"}
                      />
                    </label>
                  );
                }
                return (
                  <label key={f.name} className={f.fullSpan ? "full-span" : ""}>
                    {f.label}
                    <input
                      name={f.name}
                      type={f.type === "number" ? "number" : "text"}
                      required={f.required}
                      minLength={f.minLength}
                      maxLength={f.maxLength}
                      min={f.min}
                      max={f.max}
                      step={f.step ?? (f.type === "number" ? 1 : undefined)}
                      pattern={f.pattern}
                      title={f.title}
                      defaultValue={rawVal === null || rawVal === undefined ? "" : String(rawVal)}
                      onChange={(e) => {
                        if (f.name === "title" && hasSlugField && !editing && !slugTouched) {
                          setSlugValue(toSlug(e.target.value));
                        }
                      }}
                      placeholder={f.placeholder}
                    />
                  </label>
                );
              })}
              <div className="actions full-span">
                <button type="submit" className="btn-primary">
                  {busy ? "Saving…" : editing ? "Update & Publish" : "Create & Publish"}
                </button>
                {editing && (
                  <button type="button" onClick={() => startEdit(null)}>
                    Cancel Edit
                  </button>
                )}
              </div>
            </fieldset>
          </form>
          {error && (
            <p className="cms-inline-error" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="cms-inline-success" role="status">
              {message}
            </p>
          )}
        </section>
      )}

      <section className="overview-panel management-panel">
        <DataTable
          key={currentTab.kind}
          title={currentTab.label}
          subtitle="Filter any column directly below, sort by clicking column headers, or search across all records."
          columns={tableColumns}
          rows={tableRows}
          searchPlaceholder={`Search ${currentTab.label.toLowerCase()}…`}
          emptyMessage={`No ${currentTab.label.toLowerCase()} match your filters.`}
        />
      </section>
    </>
  );
}
