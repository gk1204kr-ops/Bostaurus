import { StatusBadge } from "@/components/ui/status-badge";
import Link from "next/link";
import { PaginationNav } from "@/components/operations/pagination-nav";
import { requirePageAccess } from "@/server/auth/http";
import { parseInput } from "@/server/api/validation";
import { getPrisma } from "@/server/db/prisma";
import { bookingOperationsQuerySchema } from "@/server/modules/operations/schemas";
import { listOperationalBookings } from "@/server/modules/operations/service";

type SearchParams = Record<string, string | string[] | undefined>;
function values(input: SearchParams) {
  return Object.fromEntries(
    Object.entries(input).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]),
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const actor = await requirePageAccess("BOOKING:VIEW");
  const raw = values(await searchParams);
  const query = parseInput(bookingOperationsQuerySchema, raw);
  const result = await listOperationalBookings(getPrisma(), actor.id, query);
  return (
    <div className="page-container">
      <p className="eyebrow">OPERATIONS / BOOKINGS</p>
      <div className="page-title">
        <div>
          <h1>Bookings</h1>
          <p>{actor.globalZoneAccess ? "All active zones" : "Assigned active zones only"}</p>
        </div>
      </div>
      <form className="filter-panel" method="get">
        <label>
          Search
          <input
            name="search"
            defaultValue={query.search}
            placeholder="Booking, customer or phone"
          />
        </label>
        <label>
          Booking status
          <select name="status" defaultValue={query.status ?? ""}>
            <option value="">All</option>
            {[
              "AWAITING_PAYMENT",
              "CONFIRMED",
              "IN_PROGRESS",
              "COMPLETED",
              "CANCELLED",
              "EXPIRED",
            ].map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
        </label>
        <label>
          Payment
          <select name="paymentStatus" defaultValue={query.paymentStatus ?? ""}>
            <option value="">All</option>
            {["CREATED", "PENDING", "PAID", "FAILED"].map((status) => (
              <option key={status}>{status}</option>
            ))}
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
        <label>
          Logistics mode
          <select name="logisticsMode" defaultValue={query.logisticsMode ?? ""}>
            <option value="">All</option>
            <option value="CUSTOMER_COURIER">Customer courier</option>
            <option value="BOSTAURUS_PICKUP">Bostaurus pickup</option>
          </select>
        </label>
        <label>
          Shipment status
          <select name="shipmentStatus" defaultValue={query.shipmentStatus ?? ""}>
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
          Sample status
          <select name="sampleStatus" defaultValue={query.sampleStatus ?? ""}>
            <option value="">All</option>
            {["EXPECTED", "RECEIVED", "ACCEPTED", "REJECTED"].map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
        </label>
        <label>
          From
          <input type="date" name="dateFrom" defaultValue={query.dateFrom} />
        </label>
        <label>
          To
          <input type="date" name="dateTo" defaultValue={query.dateTo} />
        </label>
        <div className="filter-actions">
          <button type="submit">Apply filters</button>
          <Link href="/admin/bookings">Clear</Link>
        </div>
      </form>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Booking</th>
              <th>Customer</th>
              <th>Zone</th>
              <th>Booking</th>
              <th>Payment</th>
              <th>Logistics</th>
              <th>Samples</th>
              <th>Exceptions</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {result.items.map((booking) => (
              <tr key={booking.id}>
                <td>
                  <Link href={`/admin/bookings/${booking.id}`}>{booking.bookingNumber}</Link>
                </td>
                <td>
                  <Link href={`/admin/customers/${booking.customer.id}`}>
                    {booking.customer.fullName}
                  </Link>
                  <small>{booking.customer.phone}</small>
                </td>
                <td>{booking.zone.name}</td>
                <td>
                  <StatusBadge status={booking.status} />
                </td>
                <td>
                  <StatusBadge status={booking.payment.status} />
                </td>
                <td>
                  {booking.shipment ? (
                    <>
                      {booking.shipment.flow.replaceAll("_", " ")} ·{" "}
                      <StatusBadge status={booking.shipment.status} />
                    </>
                  ) : (
                    "Not selected"
                  )}
                </td>
                <td>
                  {booking.sampleSummary.total
                    ? `${booking.sampleSummary.ACCEPTED} accepted · ${booking.sampleSummary.RECEIVED} received · ${booking.sampleSummary.EXPECTED} expected`
                    : "Not created"}
                </td>
                <td>
                  {booking.exceptions.length
                    ? booking.exceptions.map((item) => (
                        <span className={`exception exception-${item.severity}`} key={item.code}>
                          {item.label}
                        </span>
                      ))
                    : "—"}
                </td>
                <td>{booking.createdAt.toLocaleDateString("en-IN")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!result.items.length && <p className="empty-list">No bookings match these filters.</p>}
      <PaginationNav pathname="/admin/bookings" {...result.pagination} params={raw} />
    </div>
  );
}
