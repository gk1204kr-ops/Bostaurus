import Link from "next/link";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/components/ui/data-table";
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
      <section className="overview-panel management-panel">
        <DataTable
          columns={[
            { key: "customer", label: "Customer" },
            { key: "contact", label: "Contact" },
            { key: "bookings", label: "Visible bookings" },
            { key: "zones", label: "Zones" },
            { key: "lastBooking", label: "Last booking" },
          ] as DataTableColumn[]}
          rows={result.items.map((customer): DataTableRow => {
            const zoneNames = customer.zones.map((zone) => zone.name).join(", ");
            const lastText = customer.lastBookingAt?.toLocaleString("en-IN") ?? "—";
            return {
              id: customer.id,
              cells: [
                <Link key="n" href={`/admin/customers/${customer.id}`}>
                  {customer.fullName}
                </Link>,
                <span key="c">
                  {customer.phone}
                  <small>{customer.email}</small>
                </span>,
                String(customer.bookingCount),
                zoneNames || "—",
                lastText,
              ],
              filterValues: [
                customer.fullName,
                `${customer.phone ?? ""} ${customer.email ?? ""}`,
                String(customer.bookingCount),
                zoneNames,
                lastText,
              ],
              sortValues: [
                customer.fullName,
                customer.phone ?? "",
                customer.bookingCount,
                zoneNames,
                customer.lastBookingAt?.getTime() ?? 0,
              ],
            };
          })}
          searchPlaceholder="Filter customers by name, phone, email, or zone…"
          emptyMessage="No customers match these filters."
          serverPagination={{ pathname: "/admin/customers", ...result.pagination, params: raw }}
        />
      </section>
    </div>
  );
}
