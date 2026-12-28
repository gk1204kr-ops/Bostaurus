import { StatusBadge } from "@/components/ui/status-badge";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/components/ui/data-table";
import Link from "next/link";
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
      <section className="overview-panel management-panel">
        <DataTable
          columns={[
            { key: "booking", label: "Booking" },
            { key: "customer", label: "Customer" },
            { key: "flow", label: "Flow", filter: "select" },
            { key: "status", label: "Status", filter: "select" },
            { key: "courier", label: "Courier" },
            { key: "tracking", label: "Tracking / reference" },
            { key: "zone", label: "Zone", filter: "select" },
            { key: "updated", label: "Updated" },
          ] as DataTableColumn[]}
          rows={result.items.map((item): DataTableRow => {
            const flowLabel = item.flow.replaceAll("_", " ");
            const courierText = item.courierProvider ?? "—";
            const trackingText = item.trackingNumber ?? item.pickupReference ?? "—";
            const updatedText = item.updatedAt.toLocaleString("en-IN");
            return {
              id: item.id,
              cells: [
                <Link key="b" href={`/admin/shipments/${item.id}`}>
                  {item.bookingNumber}
                </Link>,
                item.customer?.fullName ?? "—",
                flowLabel,
                <span key="s">
                  <StatusBadge status={item.status} />
                  {item.status === "EXCEPTION" && (
                    <span className="exception exception-critical">Exception</span>
                  )}
                </span>,
                courierText,
                trackingText,
                item.zone.name,
                updatedText,
              ],
              filterValues: [
                item.bookingNumber,
                item.customer?.fullName ?? "",
                flowLabel,
                item.status,
                courierText,
                trackingText,
                item.zone.name,
                updatedText,
              ],
              sortValues: [
                item.bookingNumber,
                item.customer?.fullName ?? "",
                flowLabel,
                item.status,
                courierText,
                trackingText,
                item.zone.name,
                item.updatedAt.getTime(),
              ],
            };
          })}
          searchPlaceholder="Filter shipments by booking, customer, courier, or tracking ID…"
          emptyMessage="No shipments match these filters."
          serverPagination={{ pathname: "/admin/shipments", ...result.pagination, params: raw }}
        />
      </section>
    </div>
  );
}
