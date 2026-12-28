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
  const query = parseInput(shipmentOperationsQuerySchema, { ...raw, flow: "BOSTAURUS_PICKUP" });
  const result = await listStaffShipments(
    getPrisma(),
    actor.id,
    query.page,
    query.pageSize,
    "BOSTAURUS_PICKUP",
    query.status,
    query,
  );
  return (
    <div className="page-container">
      <p className="eyebrow">OPERATIONS / PICKUP REQUESTS</p>
      <h1>Pickup requests</h1>
      <form className="filter-panel" method="get">
        <label>
          Search
          <input
            name="search"
            defaultValue={query.search}
            placeholder="Booking, reference or customer"
          />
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
              "CANCELLED",
              "EXCEPTION",
            ].map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
        </label>
        <label>
          Attention
          <select name="queue" defaultValue={query.queue ?? ""}>
            <option value="">All</option>
            <option value="PICKUP_OVERDUE">Overdue pickup</option>
            <option value="EXCEPTION">Exception</option>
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
          <Link href="/admin/pickup-requests">Clear</Link>
        </div>
      </form>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Booking</th>
              <th>Customer</th>
              <th>Status</th>
              <th>Scheduled</th>
              <th>Reference</th>
              <th>Zone</th>
              <th>Attention</th>
            </tr>
          </thead>
          <tbody>
            {result.items.map((item) => {
              return (
                <tr key={item.id}>
                  <td>
                    <Link href={`/admin/shipments/${item.id}`}>{item.bookingNumber}</Link>
                  </td>
                  <td>{item.customer?.fullName}</td>
                  <td>
                    <StatusBadge status={item.status} />
                  </td>
                  <td>{item.scheduledPickupAt?.toLocaleString("en-IN") ?? "—"}</td>
                  <td>{item.pickupReference ?? "—"}</td>
                  <td>{item.zone.name}</td>
                  <td>
                    {item.pickupOverdue ? (
                      <span className="exception exception-critical">Overdue pickup</span>
                    ) : item.status === "PICKUP_REQUESTED" ? (
                      <span className="exception exception-warning">Needs scheduling</span>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!result.items.length && (
        <p className="empty-list">No pickup requests match these filters.</p>
      )}
      <PaginationNav pathname="/admin/pickup-requests" {...result.pagination} params={raw} />
    </div>
  );
}
