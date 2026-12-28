"use client";
import { StatusBadge } from "@/components/ui/status-badge";
import { ClientPagination, paginateSlice } from "@/components/ui/client-pagination";
import { type FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { writeCatalogue } from "./requests";

export type CatalogueItem = {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  defaultUnit?: string | null;
  resultType?: string;
  displayOrder?: number;
  isActive: boolean;
};

function Mutation({
  children,
}: {
  children: (state: {
    busy: boolean;
    save: (path: string, method: string, body?: unknown) => Promise<boolean>;
    message: string;
  }) => React.ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();
  async function save(path: string, method: string, body?: unknown) {
    setBusy(true);
    setMessage("");
    try {
      await writeCatalogue(path, method, body);
      setMessage("Saved.");
      router.refresh();
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to connect.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  return <>{children({ busy, save, message })}</>;
}

export function ReferenceManagement({
  kind,
  items,
  parameter = false,
  canManage = false,
}: {
  kind: "categories" | "sample-types" | "parameters";
  items: CatalogueItem[];
  parameter?: boolean;
  canManage?: boolean;
}) {
  const [selected, setSelected] = useState<CatalogueItem | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? items.filter((item) => `${item.code} ${item.name} ${item.description ?? ""}`.toLowerCase().includes(q))
      : items;
  }, [items, search]);

  const paged = paginateSlice(filtered, page, 10);

  return (
    <Mutation>
      {({ busy, save, message }) => (
        <>
          {canManage && (
            <section className="overview-panel management-panel">
              <h2>
                {selected ? "Edit" : "Create"} {kind.replace("-", " ").slice(0, -1)}
              </h2>
              <form
                key={selected?.id ?? "new"}
                className="form-stack"
                onSubmit={async (e: FormEvent<HTMLFormElement>) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const d = new FormData(form);
                  if (
                    await save(
                      kind + (selected ? "/" + selected.id : ""),
                      selected ? "PATCH" : "POST",
                      {
                        code: d.get("code"),
                        name: d.get("name"),
                        description: d.get("description") || null,
                        ...(kind === "categories"
                          ? { displayOrder: Number(d.get("displayOrder") || 0) }
                          : {}),
                        ...(kind === "sample-types"
                          ? { defaultUnit: d.get("defaultUnit") || null }
                          : {}),
                        ...(parameter
                          ? {
                              defaultUnit: d.get("defaultUnit") || null,
                              resultType: d.get("resultType"),
                            }
                          : {}),
                      },
                    )
                  ) {
                    setSelected(null);
                    form.reset();
                  }
                }}
              >
                <fieldset disabled={busy}>
                  <label>
                    Code (required)
                    <input
                      name="code"
                      required
                      defaultValue={selected?.code}
                      minLength={2}
                      pattern={"[A-Za-z0-9_\\-]{2,40}"}
                      title="Use 2–40 letters, numbers, underscores, or hyphens."
                      maxLength={40}
                    />
                  </label>
                  <label>
                    Name (required)
                    <input name="name" required defaultValue={selected?.name} maxLength={120} />
                  </label>
                  <label>
                    Description
                    <textarea
                      name="description"
                      maxLength={2000}
                      defaultValue={selected?.description ?? ""}
                    />
                  </label>
                  {kind === "categories" && (
                    <label>
                      Display order
                      <input
                        name="displayOrder"
                        type="number"
                        min="0"
                        max="100000"
                        step="1"
                        defaultValue={selected?.displayOrder ?? 0}
                      />
                    </label>
                  )}
                  {(kind === "sample-types" || parameter) && (
                    <label>
                      Default unit
                      <input
                        name="defaultUnit"
                        defaultValue={selected?.defaultUnit ?? ""}
                        maxLength={40}
                      />
                    </label>
                  )}
                  {parameter && (
                    <label>
                      Result type
                      <select name="resultType" defaultValue={selected?.resultType ?? "NUMERIC"}>
                        <option>NUMERIC</option>
                        <option>TEXT</option>
                        <option>BOOLEAN</option>
                        <option>QUALITATIVE</option>
                      </select>
                    </label>
                  )}
                  <div className="actions">
                    <button type="submit">{busy ? "Saving…" : "Save"}</button>
                    {selected && (
                      <button type="button" onClick={() => setSelected(null)}>
                        Cancel
                      </button>
                    )}
                  </div>
                </fieldset>
              </form>
              <p role="status">{message}</p>
            </section>
          )}
          <section className="overview-panel management-panel">
            <div className="table-toolbar">
              <h2>Existing</h2>
              <label>
                Search records
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Code or name…"
                />
              </label>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Name</th>
                    {parameter && <th>Result type</th>}
                    {(kind === "sample-types" || parameter) && <th>Default unit</th>}
                    <th>Status</th>
                    {canManage && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {paged.rows.map((item) => (
                    <tr key={item.id}>
                      <td>{item.code}</td>
                      <td>
                        <strong>{item.name}</strong>
                        {item.description && <small>{item.description}</small>}
                      </td>
                      {parameter && <td>{item.resultType ?? "—"}</td>}
                      {(kind === "sample-types" || parameter) && (
                        <td>{item.defaultUnit ?? "—"}</td>
                      )}
                      <td>
                        <StatusBadge status={item.isActive ? "ACTIVE" : "INACTIVE"} />
                      </td>
                      {canManage && (
                        <td>
                          <div className="table-actions">
                            <button type="button" disabled={busy} onClick={() => setSelected(item)}>
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void save(kind + "/" + item.id + "/active", "PATCH", {
                                  isActive: !item.isActive,
                                })
                              }
                            >
                              {item.isActive ? "Deactivate" : "Activate"}
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!filtered.length && <p>No records match your filter.</p>}
            <ClientPagination
              page={paged.page}
              pageSize={paged.pageSize}
              total={paged.total}
              onPageChange={setPage}
            />
          </section>
        </>
      )}
    </Mutation>
  );
}
