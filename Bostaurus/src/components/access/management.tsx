"use client";
import { StatusBadge } from "@/components/ui/status-badge";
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
        setMessage(data.error?.message ?? "Unable to save.");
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
    if (
      await mutate(selected ? "zones/" + selected.id : "zones", selected ? "PATCH" : "POST", {
        code: data.get("code"),
        name: data.get("name"),
        description: data.get("description") || null,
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
              <input name="name" required maxLength={120} defaultValue={selected?.name} />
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
        <h2>Zones</h2>
        {!items.length && <p>No zones yet. Create an operational zone above.</p>}
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((z) => (
                <tr key={z.id}>
                  <td>{z.code}</td>
                  <td>{z.name}</td>
                  <td>
                    <StatusBadge status={z.isActive ? "ACTIVE" : "INACTIVE"} />
                  </td>
                  <td>
                    <div className="actions">
                      <button disabled={busy} onClick={() => setSelected(z)}>
                        Edit
                      </button>
                      <button
                        disabled={busy}
                        onClick={() =>
                          void mutate("zones/" + z.id + "/active", "PATCH", {
                            isActive: !z.isActive,
                          })
                        }
                      >
                        {z.isActive ? "Deactivate" : "Activate"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager pagination={pagination} />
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
              <input name="name" required maxLength={120} defaultValue={selected?.name} />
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
        <h2>Staff</h2>
        {!items.length && <p>No staff found.</p>}
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Staff Member</th>
                <th>Role</th>
                <th>Zone Scope</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((user) => (
                <tr key={user.id}>
                  <td>
                    <strong>{user.name}</strong>
                    <small>{user.email}</small>
                  </td>
                  <td>
                    <form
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
                        defaultValue={user.roles[0] ?? "LAB_ASSISTANT"}
                        disabled={busy || user.id === actorId}
                      >
                        {staffRoles.map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </select>
                      <button type="submit" disabled={busy || user.id === actorId}>
                        Update
                      </button>
                    </form>
                  </td>
                  <td>
                    {user.roles.includes("SUPER_ADMIN") ? (
                      <span>All active zones</span>
                    ) : (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const d = new FormData(e.currentTarget);
                          void mutate("staff/" + user.id + "/zones", "PATCH", {
                            zoneIds: d.getAll("zoneIds"),
                          });
                        }}
                      >
                        <details>
                          <summary>
                            {user.zones
                              .filter((zone) => zone.isActive)
                              .map((zone) => zone.name)
                              .join(", ") || "No zones assigned"}
                          </summary>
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
                    )}
                  </td>
                  <td>
                    <StatusBadge status={user.isActive ? "ACTIVE" : "INACTIVE"} />
                  </td>
                  <td>
                    <div className="table-actions">
                      <button type="button" disabled={busy} onClick={() => setSelected(user)}>
                        Edit profile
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
                        {user.isActive ? "Deactivate" : "Activate"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager pagination={pagination} />
      </section>
    </>
  );
}
