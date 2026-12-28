import Link from "next/link";
import type { AccessDto } from "@/contracts/access";
import { getPrisma } from "@/server/db/prisma";
import { listStaff } from "@/server/modules/access/service";
import { listCategories, listTests } from "@/server/modules/catalogue/service";
import { listOperationalCustomers } from "@/server/modules/operations/service";
import { customerOperationsQuerySchema } from "@/server/modules/operations/schemas";
import { Icon, type IconName } from "@/components/ui/icon";

/** A presentation composition of existing authorized reads; no demo authorization rules. */
export async function FoundationDashboard({ actor }: { actor: AccessDto }) {
  const db = getPrisma();
  const can = (permission: string) => actor.permissions.includes(permission);
  const superAdmin = actor.roles.includes("SUPER_ADMIN");
  const [customers, staff, categories, tests] = await Promise.all([
    can("BOOKING:VIEW") && actor.roles.some((role) => role === "ADMIN" || role === "SUPER_ADMIN")
      ? listOperationalCustomers(
          db,
          actor.id,
          customerOperationsQuerySchema.parse({ page: 1, pageSize: 5 }),
        )
      : null,
    can("STAFF:VIEW") && superAdmin ? listStaff(db, actor.id, 1, 5) : null,
    can("CATALOGUE:VIEW") ? listCategories(db, actor.id, {}) : null,
    can("CATALOGUE:VIEW") ? listTests(db, actor.id, {}) : null,
  ]);
  const metrics: { label: string; value: number; href?: string; icon: IconName; note: string }[] = [
    ...(customers
      ? [
          {
            label: "Customers in scope",
            value: customers.pagination.total,
            href: "/admin/customers",
            icon: "customers" as const,
            note: "Existing authorized customer directory",
          },
        ]
      : []),
    ...(staff
      ? [
          {
            label: "Staff users",
            value: staff.pagination.total,
            href: "/admin/staff",
            icon: "customers" as const,
            note: "Staff identities and access",
          },
        ]
      : []),
    {
      label: "Active locations",
      value: actor.zones.filter((zone) => zone.isActive).length,
      ...(superAdmin && can("ZONE:VIEW") ? { href: "/admin/zones" } : {}),
      icon: "zones",
      note: "Locations within your access scope",
    },
    ...(categories
      ? [
          {
            label: "Test categories",
            value: categories.length,
            href: "/admin/catalogue/categories",
            icon: "categories" as const,
            note: "Configured catalogue categories",
          },
        ]
      : []),
    ...(tests
      ? [
          {
            label: "Catalogue tests",
            value: tests.length,
            href: "/admin/catalogue/tests",
            icon: "laboratory" as const,
            note: "Configured catalogue tests",
          },
        ]
      : []),
  ];
  return (
    <div className="page-container dashboard-page foundation-dashboard">
      <div className="page-title dashboard-welcome">
        <div>
          <h1>Welcome Back, {actor.name.split(" ")[0]}!</h1>
          <p>Your customers, locations and catalogue at a glance.</p>
        </div>
      </div>
      <section className="dashboard-stats" aria-label="Foundation overview">
        {metrics.map((metric) => (
          <article className="dashboard-card metric-card" key={metric.label}>
            <span className="metric-icon">
              <Icon name={metric.icon} />
            </span>
            <div className="metric-content">
              <span className="metric-label">{metric.label}</span>
              <strong>{metric.value.toLocaleString("en-IN")}</strong>
              <small>{metric.note}</small>
              {metric.href && <Link href={metric.href}>View details</Link>}
            </div>
          </article>
        ))}
      </section>
      <div className="dashboard-insights">
        <section className="dashboard-card">
          <div className="card-heading">
            <h2>Quick Actions</h2>
          </div>
          <div className="quick-actions">
            {customers && (
              <Link className="quick-action" href="/admin/customers">
                View Customers <Icon name="chevron" />
              </Link>
            )}
            {staff && (
              <Link className="quick-action" href="/admin/staff">
                Manage Staff &amp; Roles <Icon name="chevron" />
              </Link>
            )}
            {superAdmin && can("ZONE:VIEW") && (
              <Link className="quick-action" href="/admin/zones">
                Manage Zones <Icon name="chevron" />
              </Link>
            )}
            {can("SERVICEABILITY:VIEW") && (
              <Link className="quick-action" href="/admin/service-areas">
                Configure Service Areas <Icon name="chevron" />
              </Link>
            )}
            {categories && (
              <Link className="quick-action" href="/admin/catalogue/categories">
                Manage Catalogue <Icon name="chevron" />
              </Link>
            )}
          </div>
        </section>
        <section className="dashboard-card">
          <div className="card-heading">
            <h2>Your Access</h2>
          </div>
          <p>{actor.roles.join(", ")}</p>
          <p>{actor.permissions.length} assigned permissions</p>
          <p>{actor.globalZoneAccess ? "Global location access" : "Assigned location access"}</p>
        </section>
        <section className="dashboard-card">
          <div className="card-heading">
            <h2>Locations</h2>
          </div>
          {actor.zones.length ? (
            <ul>
              {actor.zones.map((zone) => (
                <li key={zone.id}>
                  {zone.name} · {zone.code}
                </li>
              ))}
            </ul>
          ) : (
            <p>No active locations assigned.</p>
          )}
        </section>
      </div>
      {customers && (
        <section className="dashboard-card">
          <div className="card-heading">
            <h2>Recent Customers in Scope</h2>
            <Link href="/admin/customers">View all</Link>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Email</th>
                </tr>
              </thead>
              <tbody>
                {customers.items.map((customer) => (
                  <tr key={customer.id}>
                    <td>
                      <Link href={`/admin/customers/${customer.id}`}>{customer.fullName}</Link>
                    </td>
                    <td>{customer.phone}</td>
                    <td>{customer.email ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!customers.items.length && <p>No customers in your authorized directory yet.</p>}
          </div>
        </section>
      )}
    </div>
  );
}
