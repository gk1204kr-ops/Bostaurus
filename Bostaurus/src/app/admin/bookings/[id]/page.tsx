import { StatusBadge } from "@/components/ui/status-badge";
import Link from "next/link";
import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { getOperationalBooking } from "@/server/modules/operations/service";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePageAccess("BOOKING:VIEW");
  const booking = await getOperationalBooking(getPrisma(), actor.id, (await params).id);
  return (
    <div className="page-container">
      <p className="eyebrow">OPERATIONS / BOOKING DETAIL</p>
      <Link href="/admin/bookings">Back to bookings</Link>
      <div className="page-title detail-heading">
        <div>
          <h1>{booking.bookingNumber}</h1>
          <p>
            <StatusBadge status={booking.status} /> · {booking.createdAt.toLocaleString("en-IN")}
          </p>
        </div>
        <span className="badge">{booking.zone.name}</span>
      </div>
      {booking.exceptions.length > 0 && (
        <section className="exception-panel" aria-label="Operational exceptions">
          <h2>Exceptions requiring attention</h2>
          <div className="actions">
            {booking.exceptions.map((item) => (
              <span className={`exception exception-${item.severity}`} key={item.code}>
                {item.label}
              </span>
            ))}
          </div>
        </section>
      )}
      <div className="detail-grid">
        <section className="management-panel">
          <h2>Customer and address</h2>
          <p>
            <Link href={`/admin/customers/${booking.customer.id}`}>
              {booking.customer.fullName}
            </Link>{" "}
            · {booking.customer.phone}
          </p>
          {booking.customer.email && <p>{booking.customer.email}</p>}
          <address>
            {booking.address.recipientName}
            <br />
            {booking.address.addressLine1}
            {booking.address.addressLine2 ? `, ${booking.address.addressLine2}` : ""}
            <br />
            {booking.address.city}, {booking.address.state} {booking.address.postalCode}
          </address>
        </section>
        <section className="management-panel">
          <h2>Payment summary</h2>
          <p>
            <strong>
              <StatusBadge status={booking.payment.status} />
            </strong>
          </p>
          <p>
            {booking.currency} {booking.total} · {booking.payment.attempts} attempt
            {booking.payment.attempts === 1 ? "" : "s"}
          </p>
          {booking.payment.paidAt && (
            <p>Verified {booking.payment.paidAt.toLocaleString("en-IN")}</p>
          )}
          {booking.payment.latestFailureReason && <p>{booking.payment.latestFailureReason}</p>}
        </section>
        <section className="management-panel">
          <h2>Shipment and logistics</h2>
          {booking.shipment ? (
            <>
              <p>
                <Link href={`/admin/shipments/${booking.shipment.id}`}>
                  {booking.shipment.flow.replaceAll("_", " ")}
                </Link>{" "}
                · <StatusBadge status={booking.shipment.status} />
              </p>
              <p>
                {booking.shipment.courierProvider ?? "Courier pending"} ·{" "}
                {booking.shipment.trackingNumber ??
                  booking.shipment.pickupReference ??
                  "Reference pending"}
              </p>
            </>
          ) : (
            <p>Logistics mode has not been selected.</p>
          )}
        </section>
      </div>
      <section className="management-panel">
        <h2>Booked tests and packages</h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Test</th>
                <th>Source</th>
                <th>Sample requirement</th>
                <th>Booked price</th>
              </tr>
            </thead>
            <tbody>
              {booking.items.map((item) => (
                <tr key={item.id}>
                  <td>
                    {item.testCode} · {item.testName}
                  </td>
                  <td>{item.sourcePackageName ?? "Individual test"}</td>
                  <td>
                    {item.definition.sampleType.name}
                    {item.definition.sampleQuantity
                      ? ` · ${item.definition.sampleQuantity} ${item.definition.sampleQuantityUnit ?? ""}`
                      : ""}
                  </td>
                  <td>
                    {item.currency} {item.unitPrice}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="management-panel">
        <h2>Samples and accessions</h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Sample</th>
                <th>Test</th>
                <th>Status</th>
                <th>Condition</th>
                <th>Accession</th>
                <th>Rejection</th>
              </tr>
            </thead>
            <tbody>
              {booking.samples.map((sample) => (
                <tr key={sample.id}>
                  <td>
                    <Link href={`/admin/lab-intake/${sample.id}`}>{sample.sampleIdentifier}</Link>
                  </td>
                  <td>{sample.testName}</td>
                  <td>
                    <StatusBadge status={sample.status} />
                  </td>
                  <td>{sample.condition ?? "—"}</td>
                  <td>{sample.accessionNumber ?? "—"}</td>
                  <td>{sample.rejectionReason ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!booking.samples.length && <p>No samples have been initialized.</p>}
      </section>
      <section className="management-panel">
        <h2>Operational timeline</h2>
        <ol className="timeline">
          {booking.timeline.map((event) => (
            <li key={event.id}>
              <time>{event.at.toLocaleString("en-IN")}</time>
              <strong>{event.label}</strong>
              <span>
                {event.source}
                {event.status ? ` · ${event.status.replaceAll("_", " ")}` : ""}
                {event.actor ? ` · ${event.actor.name}` : ""}
              </span>
              {event.notes && <p>{event.notes}</p>}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
