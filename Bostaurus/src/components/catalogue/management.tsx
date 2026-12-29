"use client";
import { StatusBadge } from "@/components/ui/status-badge";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/components/ui/data-table";
import { Icon } from "@/components/ui/icon";
import { type FormEvent, useState } from "react";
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

  const singularLabel: Record<"categories" | "sample-types" | "parameters", string> = {
    categories: "Category",
    "sample-types": "Sample Type",
    parameters: "Parameter",
  };

  return (
    <Mutation>
      {({ busy, save, message }) => (
        <>
          {canManage && (
            <section className="overview-panel management-panel">
              <h2>
                {selected ? "Edit" : "Create"} {singularLabel[kind]}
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
            <DataTable
              title="Existing"
              subtitle="Filter any column below or sort alphabetically."
              columns={[
                { key: "code", label: "Code" },
                { key: "name", label: "Name" },
                ...(parameter ? [{ key: "resultType", label: "Result type", filter: "select" as const }] : []),
                ...(kind === "sample-types" || parameter
                  ? [{ key: "defaultUnit", label: "Default unit" }]
                  : []),
                { key: "status", label: "Status", filter: "select", filterOptions: ["Active", "Inactive"] },
                ...(canManage ? [{ key: "actions", label: "Actions", filter: "none" as const }] : []),
              ] as DataTableColumn[]}
              rows={items.map((item): DataTableRow => {
                const cells: React.ReactNode[] = [
                  item.code,
                  <span key="n">
                    <strong>{item.name}</strong>
                    {item.description && <small>{item.description}</small>}
                  </span>,
                ];
                const filterValues: string[] = [
                  item.code,
                  `${item.name} ${item.description ?? ""}`,
                ];
                if (parameter) {
                  cells.push(item.resultType ?? "—");
                  filterValues.push(item.resultType ?? "");
                }
                if (kind === "sample-types" || parameter) {
                  cells.push(item.defaultUnit ?? "—");
                  filterValues.push(item.defaultUnit ?? "");
                }
                cells.push(<StatusBadge key="s" status={item.isActive ? "ACTIVE" : "INACTIVE"} />);
                filterValues.push(item.isActive ? "Active" : "Inactive");
                if (canManage) {
                  cells.push(
                    <div key="a" className="table-actions">
                      <button type="button" disabled={busy} onClick={() => setSelected(item)}>
                        <Icon name="edit" className="btn-icon" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        className={item.isActive ? "btn-danger" : ""}
                        disabled={busy}
                        onClick={() =>
                          void save(kind + "/" + item.id + "/active", "PATCH", {
                            isActive: !item.isActive,
                          })
                        }
                      >
                        <Icon name="power" className="btn-icon" />
                        <span>{item.isActive ? "Deactivate" : "Activate"}</span>
                      </button>
                    </div>,
                  );
                  filterValues.push("");
                }
                return { id: item.id, cells, filterValues };
              })}
              searchPlaceholder="Search by code, name, or description…"
              emptyMessage="No records match your filter."
            />
          </section>
        </>
      )}
    </Mutation>
  );
}
