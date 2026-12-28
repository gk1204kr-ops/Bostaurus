import Link from "next/link";
import { StatusBadge } from "@/components/ui/status-badge";
import { requirePageAccess } from "@/server/auth/http";

export default async function AdminAccountPage() {
  const actor = await requirePageAccess("DASHBOARD:VIEW");
  const isSuperAdmin = actor.roles.includes("SUPER_ADMIN");

  return (
    <div className="page-container">
      <p className="eyebrow">STAFF WORKSPACE / MY ACCOUNT</p>
      <div className="page-title detail-heading">
        <div>
          <h1>{actor.name}</h1>
          <p>{actor.email ?? "No email assigned"}</p>
        </div>
        <StatusBadge status={actor.isActive ? "ACTIVE" : "INACTIVE"} />
      </div>

      <div className="detail-grid">
        <section className="overview-panel management-panel">
          <h2>Account &amp; Role Profile</h2>
          <dl>
            <dt>Full name</dt>
            <dd>{actor.name}</dd>
            <dt>Email</dt>
            <dd>{actor.email ?? "—"}</dd>
            <dt>Account ID</dt>
            <dd>{actor.id}</dd>
            <dt>Assigned roles</dt>
            <dd>{actor.roles.join(", ")}</dd>
            <dt>Zone scope</dt>
            <dd>
              {isSuperAdmin || actor.globalZoneAccess
                ? "Global access across all active zones"
                : `${actor.zones.length} assigned active zone(s)`}
            </dd>
          </dl>
        </section>

        <section className="overview-panel management-panel">
          <h2>Assigned Zone Access</h2>
          {isSuperAdmin || actor.globalZoneAccess ? (
            <p>
              As <strong>Super Admin</strong>, this account has unrestricted access across all active
              operational zones ({actor.zones.length} active zones currently configured).
            </p>
          ) : actor.zones.length === 0 ? (
            <p>No active operational zones are assigned to this account yet.</p>
          ) : null}
          {actor.zones.length > 0 && (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Zone Code</th>
                    <th>Zone Name</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {actor.zones.map((zone) => (
                    <tr key={zone.id}>
                      <td>{zone.code}</td>
                      <td>{zone.name}</td>
                      <td>
                        <StatusBadge status={zone.isActive ? "ACTIVE" : "INACTIVE"} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <section className="overview-panel management-panel">
        <h2>Authorized Workspace Permissions ({actor.permissions.length})</h2>
        <p>
          Permissions are enforced server-side on every admin page and API route.
        </p>
        <div className="actions" style={{ flexWrap: "wrap", gap: 8 }}>
          {actor.permissions.map((perm) => (
            <span key={perm} className="action-pill">
              {perm}
            </span>
          ))}
        </div>
        <div className="actions" style={{ marginTop: 16 }}>
          <Link href="/admin">Back to Dashboard</Link>
        </div>
      </section>
    </div>
  );
}
