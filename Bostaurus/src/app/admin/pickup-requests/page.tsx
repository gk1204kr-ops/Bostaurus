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
      <section className="overview-panel management-panel">
        <DataTable
          columns={[
            { key: "booking", label: "Booking" },
            { key: "customer", label: "Customer" },
            { key: "status", label: "Status", filter: "select" },
            { key: "scheduled", label: "Scheduled" },
            { key: "reference", label: "Reference" },
            { key: "zone", label: "Zone", filter: "select" },
            { key: "attention", label: "Attention", filter: "select" },
          ] as DataTableColumn[]}
          rows={result.items.map((item): DataTableRow => {
            const schedText = item.scheduledPickupAt?.toLocaleString("en-IN") ?? "—";
            const refText = item.pickupReference ?? "—";
            const attentionText = item.pickupOverdue
              ? "Overdue pickup"
              : item.status === "PICKUP_REQUESTED"
                ? "Needs scheduling"
                : "Normal";
            return {
              id: item.id,
              cells: [
                <Link key="b" href={`/admin/shipments/${item.id}`}>
                  {item.bookingNumber}
                </Link>,
                item.customer?.fullName ?? "—",
                <StatusBadge key="s" status={item.status} />,
                schedText,
                refText,
                item.zone.name,
                item.pickupOverdue ? (
                  <span key="a" className="exception exception-critical">
                    Overdue pickup
                  </span>
                ) : item.status === "PICKUP_REQUESTED" ? (
                  <span key="a" className="exception exception-warning">
                    Needs scheduling
                  </span>
                ) : (
                  "—"
                ),
              ],
              filterValues: [
                item.bookingNumber,
                item.customer?.fullName ?? "",
                item.status,
                schedText,
                refText,
                item.zone.name,
                attentionText,
              ],
              sortValues: [
                item.bookingNumber,
                item.customer?.fullName ?? "",
                item.status,
                item.scheduledPickupAt?.getTime() ?? 0,
                refText,
                item.zone.name,
                attentionText,
              ],
            };
          })}
          searchPlaceholder="Filter pickup requests by booking, customer, reference, or zone…"
          emptyMessage="No pickup requests match these filters."
          serverPagination={{ pathname: "/admin/pickup-requests", ...result.pagination, params: raw }}
        />
      </section>
    </div>
  );
}
