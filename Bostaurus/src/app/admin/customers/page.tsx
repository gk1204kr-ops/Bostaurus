import Link from "next/link";
import { PaginationNav } from "@/components/operations/pagination-nav";
import { parseInput } from "@/server/api/validation";
import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { customerOperationsQuerySchema } from "@/server/modules/operations/schemas";
import { listOperationalCustomers } from "@/server/modules/operations/service";

type SearchParams = Record<string, string | string[] | undefined>;
export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const actor = await requirePageAccess("BOOKING:VIEW");
  const raw = Object.fromEntries(
    Object.entries(await searchParams).map(([key, value]) => [
      key,
      Array.isArray(value) ? value[0] : value,
    ]),
  );
  const query = parseInput(customerOperationsQuerySchema, raw);
  const result = await listOperationalCustomers(getPrisma(), actor.id, query);
  return (
    <div className="page-container">
      <p className="eyebrow">OPERATIONS / CUSTOMERS</p>
      <h1>Customers</h1>
      <p>
        Customers connected to bookings in{" "}
        {actor.globalZoneAccess ? "all active zones" : "your assigned active zones"}.
      </p>
      <form className="filter-panel" method="get">
        <label>
          Search
          <input name="search" defaultValue={query.search} placeholder="Name, phone or email" />
        </label>
        <label>
          Zone
          <select name="zoneId" defaultValue={query.zoneId ?? ""}>
            <option value="">All accessible</option>
            {actor.zones.map((zone) => (
              <option value={zone.id} key={zone.id}>
                {zone.name}
              </option>
            ))}
          </select>
        </label>
        <div className="filter-actions">
          <button type="submit">Apply filters</button>
          <Link href="/admin/customers">Clear</Link>
        </div>
      </form>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Customer</th>
              <th>Contact</th>
              <th>Visible bookings</th>
              <th>Zones</th>
              <th>Last booking</th>
            </tr>
          </thead>
          <tbody>
            {result.items.map((customer) => (
              <tr key={customer.id}>
                <td>
                  <Link href={`/admin/customers/${customer.id}`}>{customer.fullName}</Link>
                </td>
                <td>
                  {customer.phone}
                  <small>{customer.email}</small>
                </td>
                <td>{customer.bookingCount}</td>
                <td>{customer.zones.map((zone) => zone.name).join(", ")}</td>
                <td>{customer.lastBookingAt?.toLocaleString("en-IN") ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!result.items.length && <p className="empty-list">No customers match these filters.</p>}
      <PaginationNav pathname="/admin/customers" {...result.pagination} params={raw} />
    </div>
  );
}
