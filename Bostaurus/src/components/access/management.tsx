"use client";
import { StatusBadge } from "@/components/ui/status-badge";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/components/ui/data-table";
import { Icon } from "@/components/ui/icon";
import { extractApiErrorMessage } from "@/lib/form-validation";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { PermissionCode, StaffDto } from "@/contracts/access";
import { PERMISSION_GROUPS, staffRoles } from "@/contracts/access";

export interface ZoneDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
}
export interface RoleDto {
  id: string;
  code: string;
  name: string | null;
  description: string | null;
  isSystem: boolean;
  isCustom: boolean;
  isActive: boolean;
  permissions: string[];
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
      setMessage("Saved successfully.");
      router.refresh();
      return true;
    } catch {
      setMessage("Unable to connect. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, message, setMessage, mutate };
}

function PermissionMatrix({
  selected,
  onChange,
  disabled,
}: {
  selected: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}) {
  const selectedSet = new Set(selected);

  function toggleOne(perm: PermissionCode) {
    const next = new Set(selectedSet);
    if (next.has(perm)) next.delete(perm);
    else next.add(perm);
    onChange([...next]);
  }

  function toggleGroup(items: PermissionCode[]) {
    const allSelected = items.every((p) => selectedSet.has(p));
    const next = new Set(selectedSet);
    for (const p of items) {
      if (allSelected) next.delete(p);
      else next.add(p);
    }
    onChange([...next]);
  }

  return (
    <div className="rbac-matrix">
      {PERMISSION_GROUPS.map((grp) => {
        const allSelected = grp.items.every((p) => selectedSet.has(p));
        return (
          <div className="rbac-group-card" key={grp.group}>
            <div className="rbac-group-head">
              <strong>{grp.group}</strong>
              <button
                type="button"
                className="rbac-select-all"
                disabled={disabled}
                onClick={() => toggleGroup(grp.items)}
              >
                {allSelected ? "Clear group" : "Select all"}
              </button>
            </div>
            <div className="rbac-perm-grid">
              {grp.items.map((perm) => (
                <label className="rbac-perm-item" key={perm}>
                  <input
                    type="checkbox"
                    disabled={disabled}
                    checked={selectedSet.has(perm)}
                    onChange={() => toggleOne(perm)}
                  />
                  <span>{perm}</span>
                </label>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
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
  roles = [],
  actorId,
  canManageRoles = false,
  canResetPassword = false,
}: {
  items: StaffDto[];
  pagination: Page;
  zones: ZoneDto[];
  roles?: RoleDto[];
  actorId: string;
  canManageRoles?: boolean;
  canResetPassword?: boolean;
}) {
  const [activeTab, setActiveTab] = useState<"users" | "roles">("users");
  const [selected, setSelected] = useState<StaffDto | null>(null);
  const [createPerms, setCreatePerms] = useState<string[]>([]);
  const [permModalUser, setPermModalUser] = useState<StaffDto | null>(null);
  const [permDraft, setPermDraft] = useState<string[]>([]);
  const [pwModalUser, setPwModalUser] = useState<StaffDto | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [selectedRole, setSelectedRole] = useState<RoleDto | null>(null);
  const [rolePerms, setRolePerms] = useState<string[]>([]);
  const { busy, message, setMessage, mutate } = useMutation();

  const availableRoleCodes =
    roles.length > 0
      ? roles.filter((r) => r.isActive).map((r) => r.code)
      : [...staffRoles];

  async function saveStaff(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = new FormData(form);
    const body = {
      name: d.get("name"),
      email: d.get("email"),
      ...(!selected
        ? {
            password: d.get("password"),
            role: d.get("role"),
            ...(createPerms.length > 0 ? { customPermissions: createPerms } : {}),
          }
        : {}),
    };
    if (
      await mutate(selected ? "staff/" + selected.id : "staff", selected ? "PATCH" : "POST", body)
    ) {
      setSelected(null);
      setCreatePerms([]);
      form.reset();
    }
  }

  async function saveUserPermissions() {
    if (!permModalUser) return;
    if (
      await mutate("staff/" + permModalUser.id + "/permissions", "PATCH", {
        permissions: permDraft,
      })
    ) {
      setPermModalUser(null);
    }
  }

  async function savePasswordReset(e: FormEvent) {
    e.preventDefault();
    if (!pwModalUser) return;
    if (
      await mutate("staff/" + pwModalUser.id + "/reset-password", "POST", {
        password: newPassword,
      })
    ) {
      setPwModalUser(null);
      setNewPassword("");
    }
  }

  async function saveRoleForm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = new FormData(form);
    const payload = {
      ...(selectedRole ? {} : { code: String(d.get("code") ?? "").trim().toUpperCase() }),
      name: String(d.get("name") ?? "").trim(),
      description: String(d.get("description") ?? "").trim() || null,
      permissions: rolePerms,
    };
    const ok = selectedRole
      ? await mutate(`roles/${selectedRole.id}/permissions`, "PATCH", payload)
      : await mutate("roles", "POST", payload);
    if (ok) {
      setSelectedRole(null);
      setRolePerms([]);
      form.reset();
    }
  }

  return (
    <>
      <div className="cms-tabs" style={{ marginBottom: 18 }}>
        <button
          type="button"
          className={`cms-tab-btn ${activeTab === "users" ? "is-active" : ""}`}
          onClick={() => {
            setMessage("");
            setActiveTab("users");
          }}
        >
          Staff Accounts ({items.length})
        </button>
        {(roles.length > 0 || canManageRoles) && (
          <button
            type="button"
            className={`cms-tab-btn ${activeTab === "roles" ? "is-active" : ""}`}
            onClick={() => {
              setMessage("");
              setActiveTab("roles");
            }}
          >
            Custom Roles &amp; Permission Matrix ({roles.length})
          </button>
        )}
      </div>

      {message && (
        <div className="cms-help-banner" role="status" style={{ marginBottom: 14 }}>
          {message}
        </div>
      )}

      {activeTab === "users" && (
        <>
          <section className="overview-panel management-panel">
            <h2>{selected ? "Edit staff profile" : "Create authorized staff user"}</h2>
            <form key={selected?.id ?? "new"} className="form-stack" onSubmit={saveStaff}>
              <fieldset disabled={busy}>
                <label>
                  Full Name
                  <input
                    name="name"
                    required
                    minLength={2}
                    maxLength={120}
                    defaultValue={selected?.name}
                  />
                </label>
                <label>
                  Email Address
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
                      Initial Password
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
                    <p id="password-policy" className="muted-note">
                      Minimum 12 characters, max 72 UTF-8 bytes.
                    </p>
                    <label>
                      Assigned Role
                      <select name="role" defaultValue="LAB_ASSISTANT">
                        {availableRoleCodes.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </label>
                    {canManageRoles && (
                      <details className="rbac-details-block">
                        <summary>
                          Optional Extra Module &amp; CMS Permissions ({createPerms.length} selected)
                        </summary>
                        <PermissionMatrix
                          selected={createPerms}
                          onChange={setCreatePerms}
                          disabled={busy}
                        />
                      </details>
                    )}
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
          </section>

          <section className="overview-panel management-panel">
            <DataTable
              title="Staff Accounts & Access"
              subtitle="Assign built-in or custom roles, zones, direct permission overrides, or reset passwords."
              columns={[
                { key: "member", label: "Staff Member" },
                {
                  key: "role",
                  label: "Role",
                  filter: "select",
                  filterOptions: availableRoleCodes,
                },
                { key: "zones", label: "Zone Scope" },
                {
                  key: "status",
                  label: "Status",
                  filter: "select",
                  filterOptions: ["Active", "Inactive"],
                },
                { key: "actions", label: "Actions", filter: "none" },
              ] as DataTableColumn[]}
              rows={items.map((user): DataTableRow => {
                const primaryRole = user.roles[0] ?? "LAB_ASSISTANT";
                const extraCount = user.customPermissions?.length ?? 0;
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
                      {extraCount > 0 && (
                        <small className="rbac-extra-badge">
                          +{extraCount} direct permission{extraCount === 1 ? "" : "s"}
                        </small>
                      )}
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
                        {availableRoleCodes.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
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
                        <span>Edit</span>
                      </button>
                      {canManageRoles && !user.roles.includes("SUPER_ADMIN") && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setPermModalUser(user);
                            setPermDraft(user.customPermissions ?? []);
                          }}
                        >
                          <Icon name="check" className="btn-icon" />
                          <span>Permissions ({extraCount})</span>
                        </button>
                      )}
                      {canResetPassword && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setPwModalUser(user);
                            setNewPassword("");
                          }}
                        >
                          <span>Reset password</span>
                        </button>
                      )}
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
      )}

      {activeTab === "roles" && (
        <>
          {canManageRoles && (
            <section className="overview-panel management-panel">
              <h2>
                {selectedRole
                  ? `Edit Role Permissions: ${selectedRole.code}`
                  : "Create Custom Role"}
              </h2>
              <p className="muted-note">
                Define a custom role (for example <code>CMS_EDITOR</code>,{" "}
                <code>FINANCE_AUDITOR</code>, or <code>REGIONAL_SUPERVISOR</code>) and select exact
                module, action, and CMS page permissions.
              </p>
              <form key={selectedRole?.id ?? "new-role"} className="form-stack" onSubmit={saveRoleForm}>
                <fieldset disabled={busy}>
                  <div className="cms-form-grid">
                    {!selectedRole && (
                      <label>
                        Role Code (uppercase letters, digits, underscores)
                        <input
                          name="code"
                          required
                          minLength={3}
                          maxLength={40}
                          pattern="[A-Za-z][A-Za-z0-9_]{2,39}"
                          placeholder="CMS_EDITOR"
                        />
                      </label>
                    )}
                    <label>
                      Role Display Name
                      <input
                        name="name"
                        required
                        minLength={2}
                        maxLength={80}
                        defaultValue={selectedRole?.name ?? ""}
                        placeholder="Website CMS Editor"
                      />
                    </label>
                    <label className="full-span">
                      Description
                      <input
                        name="description"
                        maxLength={240}
                        defaultValue={selectedRole?.description ?? ""}
                        placeholder="Manages Home, About Us & Services page sections without billing access."
                      />
                    </label>
                  </div>
                  <PermissionMatrix
                    selected={rolePerms}
                    onChange={setRolePerms}
                    disabled={busy}
                  />
                  <div className="actions" style={{ marginTop: 14 }}>
                    <button type="submit">
                      {busy
                        ? "Saving…"
                        : selectedRole
                          ? "Save Role Permissions"
                          : "Create Custom Role"}
                    </button>
                    {selectedRole && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRole(null);
                          setRolePerms([]);
                        }}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </fieldset>
              </form>
            </section>
          )}

          <section className="overview-panel management-panel">
            <DataTable
              title="Configured Roles & Permissions"
              subtitle="Built-in system roles and Super Admin custom roles."
              columns={[
                { key: "code", label: "Role Code" },
                { key: "name", label: "Role Name" },
                { key: "type", label: "Type", filter: "select", filterOptions: ["Built-in", "Custom"] },
                { key: "count", label: "Permissions" },
                { key: "actions", label: "Actions", filter: "none" },
              ]}
              rows={roles.map((r): DataTableRow => ({
                id: r.id,
                cells: [
                  <strong key="c">{r.code}</strong>,
                  <span key="n">
                    <strong>{r.name ?? r.code}</strong>
                    {r.description && <small>{r.description}</small>}
                  </span>,
                  <StatusBadge key="t" status={r.isCustom ? "CUSTOM" : "SYSTEM"} />,
                  `${r.permissions.length} granted`,
                  <div key="a" className="table-actions">
                    {canManageRoles && r.code !== "SUPER_ADMIN" && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRole(r);
                          setRolePerms(r.permissions);
                        }}
                      >
                        <Icon name="edit" className="btn-icon" />
                        <span>Edit permissions</span>
                      </button>
                    )}
                  </div>,
                ],
                filterValues: [
                  r.code,
                  `${r.name ?? ""} ${r.description ?? ""}`,
                  r.isCustom ? "Custom" : "Built-in",
                  String(r.permissions.length),
                  "",
                ],
              }))}
              searchPlaceholder="Search roles…"
              emptyMessage="No roles configured."
            />
          </section>
        </>
      )}

      {permModalUser && (
        <div className="cms-modal-backdrop" role="dialog" aria-modal="true">
          <div className="cms-modal-card">
            <div className="cms-modal-head">
              <div>
                <h3>Direct Module &amp; CMS Permissions — {permModalUser.name}</h3>
                <p className="muted-note">
                  Granted in addition to role <strong>{permModalUser.roles.join(", ")}</strong>. All
                  API endpoints enforce these permissions server-side.
                </p>
              </div>
              <button type="button" onClick={() => setPermModalUser(null)}>
                Close
              </button>
            </div>
            <PermissionMatrix selected={permDraft} onChange={setPermDraft} disabled={busy} />
            <div className="actions" style={{ marginTop: 16 }}>
              <button type="button" disabled={busy} onClick={() => void saveUserPermissions()}>
                {busy ? "Saving…" : "Save User Permissions"}
              </button>
              <button type="button" onClick={() => setPermModalUser(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {pwModalUser && (
        <div className="cms-modal-backdrop" role="dialog" aria-modal="true">
          <div className="cms-modal-card" style={{ maxWidth: 480 }}>
            <div className="cms-modal-head">
              <div>
                <h3>Reset Password — {pwModalUser.name}</h3>
                <p className="muted-note">
                  Existing active sessions for this user will be revoked immediately.
                </p>
              </div>
              <button type="button" onClick={() => setPwModalUser(null)}>
                Close
              </button>
            </div>
            <form className="form-stack" onSubmit={savePasswordReset}>
              <label>
                New Temporary Password (min 12 chars)
                <input
                  type="password"
                  required
                  minLength={12}
                  maxLength={72}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </label>
              <div className="actions">
                <button type="submit" disabled={busy}>
                  {busy ? "Resetting…" : "Confirm Password Reset"}
                </button>
                <button type="button" onClick={() => setPwModalUser(null)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
