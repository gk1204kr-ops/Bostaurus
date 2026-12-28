"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { StatusBadge } from "@/components/ui/status-badge";
import { ClientPagination, paginateSlice } from "@/components/ui/client-pagination";

export type CmsFieldDef = {
  name: string;
  label: string;
  type?: "text" | "textarea" | "number" | "checkbox" | "select" | "image";
  required?: boolean;
  options?: { value: string; label: string }[];
  fullSpan?: boolean;
  placeholder?: string;
  defaultValue?: string | number | boolean;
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
  columns: { key: string; label: string }[];
  items: CmsItemRecord[];
};

async function uploadImageFile(file: File): Promise<string> {
  const form = new FormData();
  form.set("image", file);
  const res = await fetch("/api/v1/admin/cms/upload", { method: "POST", body: form });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error?.message ?? "Image upload failed.");
  return body.data.imageUrl as string;
}

export function CmsCrudManager({
  tabs,
  canManage,
}: {
  tabs: CmsTabConfig[];
  canManage: boolean;
}) {
  const [activeKind, setActiveKind] = useState(tabs[0].kind);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<CmsItemRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();

  const currentTab = tabs.find((t) => t.kind === activeKind) ?? tabs[0];
  const q = search.trim().toLowerCase();
  const filtered = q
    ? currentTab.items.filter((item) => JSON.stringify(item).toLowerCase().includes(q))
    : currentTab.items;
  const paged = paginateSlice(filtered, page, 10);

  function startEdit(item: CmsItemRecord | null) {
    setEditing(item);
    setError("");
    setMessage("");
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
        } else {
          const val = String(fd.get(f.name) ?? "").trim();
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
      if (!res.ok) throw new Error(body.error?.message ?? "Unable to save CMS item.");
      setMessage(editing ? "Updated successfully." : "Created successfully.");
      setEditing(null);
      setImageUrls({});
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
      if (!res.ok) throw new Error(body.error?.message ?? "Unable to delete item.");
      setMessage("Item deleted.");
      if (editing?.id === id) setEditing(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete item.");
    } finally {
      setBusy(false);
    }
  }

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
              setSearch("");
              setPage(1);
              setEditing(null);
              setImageUrls({});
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
          <h2>
            {editing ? `Edit ${currentTab.label}` : `Add ${currentTab.label}`}
          </h2>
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
                      <select name={f.name} defaultValue={String(rawVal ?? f.options?.[0]?.value ?? "")}>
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
                    <div key={f.name} className="full-span">
                      <label>
                        {f.label} (URL or upload)
                        <input
                          name={f.name}
                          required={f.required}
                          value={val}
                          onChange={(e) =>
                            setImageUrls((prev) => ({ ...prev, [f.name]: e.target.value }))
                          }
                          placeholder="/images/figma/home-hero.png or https://..."
                        />
                      </label>
                      <div className="table-actions" style={{ marginTop: 8 }}>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          aria-label={`Upload ${f.label}`}
                          onChange={async (ev) => {
                            const file = ev.currentTarget.files?.[0];
                            if (!file) return;
                            setUploadingField(f.name);
                            setError("");
                            try {
                              const url = await uploadImageFile(file);
                              setImageUrls((prev) => ({ ...prev, [f.name]: url }));
                              setMessage("Image uploaded to Cloudinary.");
                            } catch (err) {
                              setError(err instanceof Error ? err.message : "Upload failed.");
                            } finally {
                              setUploadingField(null);
                            }
                          }}
                        />
                        {uploadingField === f.name && <small>Uploading image…</small>}
                      </div>
                    </div>
                  );
                }
                return (
                  <label key={f.name} className={f.fullSpan ? "full-span" : ""}>
                    {f.label}
                    <input
                      name={f.name}
                      type={f.type === "number" ? "number" : "text"}
                      required={f.required}
                      defaultValue={rawVal === null || rawVal === undefined ? "" : String(rawVal)}
                      placeholder={f.placeholder}
                    />
                  </label>
                );
              })}
              <div className="actions full-span">
                <button type="submit" className="btn-primary">
                  {busy ? "Saving…" : editing ? "Update item" : "Create item"}
                </button>
                {editing && (
                  <button type="button" onClick={() => startEdit(null)}>
                    Cancel edit
                  </button>
                )}
              </div>
            </fieldset>
          </form>
          {error && <p role="alert">{error}</p>}
          {message && <p role="status">{message}</p>}
        </section>
      )}

      <section className="overview-panel management-panel">
        <div className="table-toolbar">
          <h2>{currentTab.label}</h2>
          <label>
            Search {currentTab.label.toLowerCase()}
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Filter records…"
            />
          </label>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {currentTab.columns.map((col) => (
                  <th key={col.key}>{col.label}</th>
                ))}
                <th>Order</th>
                <th>Status</th>
                {canManage && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {paged.rows.map((item) => {
                const active = item.isActive ?? item.isPublished ?? true;
                return (
                  <tr key={item.id}>
                    {currentTab.columns.map((col) => {
                      const val = item[col.key];
                      if (col.key.toLowerCase().includes("image") && typeof val === "string" && val) {
                        return (
                          <td key={col.key}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img className="catalogue-thumb" src={val} alt="" />
                          </td>
                        );
                      }
                      return (
                        <td key={col.key}>
                          {val === null || val === undefined || val === ""
                            ? "—"
                            : typeof val === "boolean"
                              ? val
                                ? "Yes"
                                : "No"
                              : String(val).length > 80
                                ? `${String(val).slice(0, 80)}…`
                                : String(val)}
                        </td>
                      );
                    })}
                    <td>{String(item.displayOrder ?? 0)}</td>
                    <td>
                      <StatusBadge status={active ? "ACTIVE" : "INACTIVE"} />
                    </td>
                    {canManage && (
                      <td>
                        <div className="table-actions">
                          <button type="button" disabled={busy} onClick={() => startEdit(item)}>
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn-danger"
                            disabled={busy}
                            onClick={() => void removeItem(String(item.id))}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!filtered.length && <p>No CMS records found.</p>}
        <ClientPagination
          page={paged.page}
          pageSize={paged.pageSize}
          total={paged.total}
          onPageChange={setPage}
        />
      </section>
    </>
  );
}
