import { StatusBadge } from "@/components/ui/status-badge";
import Link from "next/link";
import { PaginationNav } from "@/components/operations/pagination-nav";
import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { getOperationalCustomer } from "@/server/modules/operations/service";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string; pageSize?: string }>;
}) {
  const actor = await requirePageAccess("BOOKING:VIEW");
  const id = (await params).id;
  const raw = await searchParams;
  const page = Math.max(1, Number(raw.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(raw.pageSize) || 30));
  const customer = await getOperationalCustomer(getPrisma(), actor.id, id, page, pageSize);
  return (
    <div className="page-container">
      <p className="eyebrow">OPERATIONS / CUSTOMER DETAIL</p>
      <Link href="/admin/customers">Back to customers</Link>
      <h1>{customer.fullName}</h1>
      <p>
        {customer.phone}
        {customer.email ? ` · ${customer.email}` : ""}
      </p>
      <section className="management-panel">
        <h2>Operational addresses</h2>
        <div className="address-grid">
          {customer.addresses.map((address) => (
            <address className="address-card" key={address.id}>
              <strong>{address.label ?? (address.isDefault ? "Default" : "Address")}</strong>
              <br />
              {address.recipientName}
              <br />
              {address.addressLine1}
              {address.addressLine2 ? `, ${address.addressLine2}` : ""}
              <br />
              {address.city}, {address.state} {address.postalCode}
            </address>
          ))}
        </div>
        {!customer.addresses.length && (
          <p>No active address is in your authorized service areas.</p>
        )}
      </section>
      <section className="management-panel">
          <h2>Booking, shipment and sample history</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Booking</th>
                  <th>Zone</th>
                  <th>Status</th>
                  <th>Payment</th>
                  <th>Shipment</th>
                  <th>Samples</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {customer.bookings.map((booking) => (
                  <tr key={booking.id}>
                    <td>
                      <Link href={`/admin/bookings/${booking.id}`}>{booking.bookingNumber}</Link>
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
                        <StatusBadge status={booking.shipment.status} />
                      ) : (
                        "Not selected"
                      )}
                    </td>
                    <td>
                      {booking.sampleSummary.total} · {booking.sampleSummary.ACCEPTED} accepted ·{" "}
                      {booking.sampleSummary.REJECTED} rejected
                    </td>
                    <td>{booking.createdAt.toLocaleDateString("en-IN")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationNav pathname={`/admin/customers/${id}`} {...customer.pagination} />
      </section>
    </div>
  );
}
