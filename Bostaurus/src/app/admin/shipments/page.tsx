import { StatusBadge } from "@/components/ui/status-badge";
import Link from "next/link";
import { PaginationNav } from "@/components/operations/pagination-nav";
import { parseInput } from "@/server/api/validation";
import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { listStaffShipments } from "@/server/modules/logistics/service";
import { shipmentOperationsQuerySchema } from "@/server/modules/operations/schemas";

type SearchParams = Record<string, string | string[] | undefined>;
export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const actor = await requirePageAccess("LOGISTICS:VIEW");
  const raw = Object.fromEntries(
    Object.entries(await searchParams).map(([key, value]) => [
      key,
      Array.isArray(value) ? value[0] : value,
    ]),
  );
  const query = parseInput(shipmentOperationsQuerySchema, raw);
  const result = await listStaffShipments(
    getPrisma(),
    actor.id,
    query.page,
    query.pageSize,
    query.flow,
    query.status,
    query,
  );
  return (
    <div className="page-container">
      <p className="eyebrow">OPERATIONS / SHIPMENTS</p>
      <h1>Shipments</h1>
      <p>{actor.globalZoneAccess ? "All active zones" : "Assigned active zones only"}</p>
      <form className="filter-panel" method="get">
        <label>
          Search
          <input
            name="search"
            defaultValue={query.search}
            placeholder="Booking, tracking or customer"
          />
        </label>
        <label>
          Queue
          <select name="queue" defaultValue={query.queue ?? ""}>
            <option value="">All</option>
            <option value="AWAITING_DISPATCH">Pending dispatch</option>
            <option value="IN_TRANSIT">In transit</option>
            <option value="DELIVERED">Delivered</option>
            <option value="EXCEPTION">Exception</option>
          </select>
        </label>
        <label>
          Status
          <select name="status" defaultValue={query.status ?? ""}>
            <option value="">All</option>
            {[
              "PICKUP_REQUESTED",
              "PICKUP_SCHEDULED",
              "PICKED_UP",
              "IN_TRANSIT",
              "DELIVERED",
              "RECEIVED",
              "CANCELLED",
              "EXCEPTION",
            ].map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
        </label>
        <label>
          Flow
          <select name="flow" defaultValue={query.flow ?? ""}>
            <option value="">All</option>
            <option value="CUSTOMER_COURIER">Customer courier</option>
            <option value="BOSTAURUS_PICKUP">Bostaurus pickup</option>
          </select>
        </label>
        <label>
          Zone
          <select name="zoneId" defaultValue={query.zoneId ?? ""}>
            <option value="">All accessible</option>
            {actor.zones.map((zone) => (
              <option key={zone.id} value={zone.id}>
                {zone.name}
              </option>
            ))}
          </select>
        </label>
        <div className="filter-actions">
          <button type="submit">Apply filters</button>
          <Link href="/admin/shipments">Clear</Link>
        </div>
      </form>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Booking</th>
              <th>Customer</th>
              <th>Flow</th>
              <th>Status</th>
              <th>Courier</th>
              <th>Tracking / reference</th>
              <th>Zone</th>
              <th>Updated</th>
            </tr>
          </thead>
          <tbody>
            {result.items.map((item) => (
              <tr key={item.id}>
                <td>
                  <Link href={`/admin/shipments/${item.id}`}>{item.bookingNumber}</Link>
                </td>
                <td>{item.customer?.fullName}</td>
                <td>{item.flow.replaceAll("_", " ")}</td>
                <td>
                  <StatusBadge status={item.status} />
                  {item.status === "EXCEPTION" && (
                    <span className="exception exception-critical">Exception</span>
                  )}
                </td>
                <td>{item.courierProvider ?? "—"}</td>
                <td>{item.trackingNumber ?? item.pickupReference ?? "—"}</td>
                <td>{item.zone.name}</td>
                <td>{item.updatedAt.toLocaleString("en-IN")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!result.items.length && <p className="empty-list">No shipments match these filters.</p>}
      <PaginationNav pathname="/admin/shipments" {...result.pagination} params={raw} />
    </div>
  );
}
