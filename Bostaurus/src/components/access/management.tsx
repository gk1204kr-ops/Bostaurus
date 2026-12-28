"use client";
import { StatusBadge } from "@/components/ui/status-badge";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/components/ui/data-table";
import { Icon } from "@/components/ui/icon";
import { extractApiErrorMessage } from "@/lib/form-validation";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { StaffDto } from "@/contracts/access";
import { staffRoles } from "@/contracts/access";

export interface ZoneDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
}
interface Page {
  page: number;
  pageSize: number;
  total: number;
}
export function Pager({ pagination }: { pagination: Page }) {
  const { page, pageSize, total } = pagination;
  return (
    <nav className="actions" aria-label="Pagination">
      {page > 1 && <Link href={`?page=${page - 1}`}>Previous</Link>}
      <span>
        Page {page} · {total} records
      </span>
      {page * pageSize < total && <Link href={`?page=${page + 1}`}>Next</Link>}
    </nav>
  );
}
function useMutation() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();
  async function mutate(path: string, method: string, body: unknown): Promise<boolean> {
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/v1/" + path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await r.json();
      if (!r.ok) {
        setMessage(extractApiErrorMessage(data, "Unable to save."));
        return false;
      }
      setMessage("Saved.");
      router.refresh();
      return true;
    } catch {
      setMessage("Unable to connect. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, message, mutate };
}
export function ZoneManagement({ items, pagination }: { items: ZoneDto[]; pagination: Page }) {
  const [selected, setSelected] = useState<ZoneDto | null>(null);
  const { busy, message, mutate } = useMutation();
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const code = String(data.get("code") ?? "").trim();
    const name = String(data.get("name") ?? "").trim();
    if (
      await mutate(selected ? "zones/" + selected.id : "zones", selected ? "PATCH" : "POST", {
        code,
        name,
        description: String(data.get("description") ?? "").trim() || null,
      })
    ) {
      setSelected(null);
      form.reset();
    }
  }
  return (
    <>
      <section className="overview-panel management-panel">
        <h2>{selected ? "Edit zone" : "Create zone"}</h2>
        <form key={selected?.id ?? "new"} className="form-stack" onSubmit={save}>
          <fieldset disabled={busy}>
            <label>
              Code
              <input
                name="code"
                required
                minLength={2}
                maxLength={24}
                pattern="[A-Za-z0-9_-]+"
                defaultValue={selected?.code}
              />
            </label>
            <label>
              Name
              <input name="name" required minLength={2} maxLength={120} defaultValue={selected?.name} />
            </label>
            <label>
              Description
              <textarea
                name="description"
                maxLength={500}
                defaultValue={selected?.description ?? ""}
              />
            </label>
            <div className="actions">
              <button type="submit">{busy ? "Saving…" : "Save zone"}</button>
              {selected && (
                <button type="button" onClick={() => setSelected(null)}>
                  Cancel edit
                </button>
              )}
            </div>
          </fieldset>
        </form>
        <p role="status">{message}</p>
      </section>
      <section className="overview-panel management-panel">
        <DataTable
          title="Zones"
          subtitle="Filter by code, name, or active status."
          columns={[
            { key: "code", label: "Code" },
            { key: "name", label: "Name" },
            { key: "status", label: "Status", filter: "select", filterOptions: ["Active", "Inactive"] },
            { key: "actions", label: "Actions", filter: "none" },
          ]}
          rows={items.map((z): DataTableRow => ({
            id: z.id,
            cells: [
              z.code,
              z.name,
              <StatusBadge key="s" status={z.isActive ? "ACTIVE" : "INACTIVE"} />,
              <div key="a" className="table-actions">
                <button type="button" disabled={busy} onClick={() => setSelected(z)}>
                  <Icon name="edit" className="btn-icon" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  className={z.isActive ? "btn-danger" : ""}
                  disabled={busy}
                  onClick={() =>
                    void mutate("zones/" + z.id + "/active", "PATCH", {
                      isActive: !z.isActive,
                    })
                  }
                >
                  <Icon name="power" className="btn-icon" />
                  <span>{z.isActive ? "Deactivate" : "Activate"}</span>
                </button>
              </div>,
            ],
            filterValues: [z.code, z.name, z.isActive ? "Active" : "Inactive", ""],
          }))}
          searchPlaceholder="Search zones by code or name…"
          emptyMessage="No zones match your filters."
          serverPagination={{ pathname: "/admin/zones", ...pagination }}
        />
      </section>
    </>
  );
}
export function StaffManagement({
  items,
  pagination,
  zones,
  actorId,
}: {
  items: StaffDto[];
  pagination: Page;
  zones: ZoneDto[];
  actorId: string;
}) {
  const [selected, setSelected] = useState<StaffDto | null>(null);
  const { busy, message, mutate } = useMutation();
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = new FormData(form);
    const body = {
      name: d.get("name"),
      email: d.get("email"),
      ...(!selected ? { password: d.get("password"), role: d.get("role") } : {}),
    };
    if (
      await mutate(selected ? "staff/" + selected.id : "staff", selected ? "PATCH" : "POST", body)
    ) {
      setSelected(null);
      form.reset();
    }
  }
  return (
    <>
      <section className="overview-panel management-panel">
        <h2>{selected ? "Edit staff" : "Create staff"}</h2>
        <form key={selected?.id ?? "new"} className="form-stack" onSubmit={save}>
          <fieldset disabled={busy}>
            <label>
              Name
              <input name="name" required minLength={2} maxLength={120} defaultValue={selected?.name} />
            </label>
            <label>
              Email
              <input
                name="email"
                type="email"
                required
                maxLength={254}
                defaultValue={selected?.email ?? ""}
              />
            </label>
            {!selected && (
              <>
                <label>
                  Initial password
                  <input
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={12}
                    maxLength={72}
                    aria-describedby="password-policy"
                  />
                </label>
                <p id="password-policy">
                  Use at least 12 characters, at most 72 UTF-8 bytes. Avoid common passwords.
                </p>
                <label>
                  Role
                  <select name="role" defaultValue="LAB_ASSISTANT">
                    {staffRoles.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </label>
              </>
            )}
            <div className="actions">
              <button type="submit">{busy ? "Saving…" : "Save staff"}</button>
              {selected && (
                <button type="button" onClick={() => setSelected(null)}>
                  Cancel edit
                </button>
              )}
            </div>
          </fieldset>
        </form>
        <p role="status">{message}</p>
      </section>
      <section className="overview-panel management-panel">
        <DataTable
          title="Staff"
          subtitle="Filter staff by name, email, role, zone assignment, or status."
          columns={[
            { key: "member", label: "Staff Member" },
            { key: "role", label: "Role", filter: "select", filterOptions: [...staffRoles] },
            { key: "zones", label: "Zone Scope" },
            { key: "status", label: "Status", filter: "select", filterOptions: ["Active", "Inactive"] },
            { key: "actions", label: "Actions", filter: "none" },
          ] as DataTableColumn[]}
          rows={items.map((user): DataTableRow => {
            const primaryRole = user.roles[0] ?? "LAB_ASSISTANT";
            const zoneText = user.roles.includes("SUPER_ADMIN")
              ? "All active zones"
              : user.zones
                  .filter((zone) => zone.isActive)
                  .map((zone) => zone.name)
                  .join(", ") || "No zones assigned";
            return {
              id: user.id,
              cells: [
                <span key="m">
                  <strong>{user.name}</strong>
                  <small>{user.email}</small>
                </span>,
                <form
                  key="r"
                  className="table-actions"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void mutate("staff/" + user.id + "/role", "PATCH", {
                      role: new FormData(e.currentTarget).get("role"),
                    });
                  }}
                >
                  <select
                    name="role"
                    aria-label={`Role for ${user.name}`}
                    defaultValue={primaryRole}
                    disabled={busy || user.id === actorId}
                  >
                    {staffRoles.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                  <button type="submit" disabled={busy || user.id === actorId}>
                    <Icon name="check" className="btn-icon" />
                    <span>Update</span>
                  </button>
                </form>,
                user.roles.includes("SUPER_ADMIN") ? (
                  <span key="z">All active zones</span>
                ) : (
                  <form
                    key="z"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const d = new FormData(e.currentTarget);
                      void mutate("staff/" + user.id + "/zones", "PATCH", {
                        zoneIds: d.getAll("zoneIds"),
                      });
                    }}
                  >
                    <details>
                      <summary>{zoneText}</summary>
                      <div className="zone-checkbox-grid">
                        {zones
                          .filter((zone) => zone.isActive)
                          .map((zone) => (
                            <label key={zone.id}>
                              <input
                                type="checkbox"
                                name="zoneIds"
                                value={zone.id}
                                defaultChecked={user.zones.some(
                                  (assigned) => assigned.id === zone.id && assigned.isActive,
                                )}
                              />
                              {zone.name}
                            </label>
                          ))}
                      </div>
                      <button type="submit" disabled={busy}>
                        Save zones
                      </button>
                    </details>
                  </form>
                ),
                <StatusBadge key="s" status={user.isActive ? "ACTIVE" : "INACTIVE"} />,
                <div key="a" className="table-actions">
                  <button type="button" disabled={busy} onClick={() => setSelected(user)}>
                    <Icon name="edit" className="btn-icon" />
                    <span>Edit profile</span>
                  </button>
                  <button
                    type="button"
                    className={user.isActive ? "btn-danger" : ""}
                    disabled={busy || user.id === actorId}
                    onClick={() =>
                      void mutate("staff/" + user.id + "/active", "PATCH", {
                        isActive: !user.isActive,
                      })
                    }
                  >
                    <Icon name="power" className="btn-icon" />
                    <span>{user.isActive ? "Deactivate" : "Activate"}</span>
                  </button>
                </div>,
              ],
              filterValues: [
                `${user.name} ${user.email ?? ""}`,
                primaryRole,
                zoneText,
                user.isActive ? "Active" : "Inactive",
                "",
              ],
              sortValues: [
                user.name,
                primaryRole,
                zoneText,
                user.isActive ? "Active" : "Inactive",
                "",
              ],
            };
          })}
          searchPlaceholder="Search staff by name, email, role, or zone…"
          emptyMessage="No staff members match your filters."
          serverPagination={{ pathname: "/admin/staff", ...pagination }}
        />
      </section>
    </>
  );
}
