import { StatusBadge } from "@/components/ui/status-badge";
import Link from "next/link";
import { ShipmentManagement } from "@/components/logistics/shipment-management";
import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { getStaffShipment } from "@/server/modules/logistics/service";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePageAccess("LOGISTICS:VIEW");
  const shipment = await getStaffShipment(getPrisma(), actor.id, (await params).id);
  return (
    <div className="page-container">
      <p className="eyebrow">SAMPLE LOGISTICS</p>
      <Link href="/admin/shipments">Back to shipments</Link>
      <h1>{shipment.bookingNumber}</h1>
      <p>
        {shipment.flow.replaceAll("_", " ")} · <StatusBadge status={shipment.status} />
      </p>
      <section className="management-panel">
        <h2>Courier</h2>
        <p>
          {shipment.courierProvider ?? "Not assigned"} ·{" "}
          {shipment.trackingNumber ?? shipment.pickupReference ?? "No reference"}
        </p>
        <p>
          Customer: {shipment.customer?.fullName} · Zone: {shipment.zone.name}
        </p>
      </section>
      <section className="management-panel">
        <h2>Samples</h2>
        <ul>
          {shipment.samples.map((sample) => (
            <li key={sample.id}>
              {sample.sampleIdentifier} · {sample.testName} · <StatusBadge status={sample.status} />
            </li>
          ))}
        </ul>
      </section>
      <section className="management-panel">
        <h2>Chain of custody</h2>
        <ol>
          {shipment.events?.map((event) => (
            <li key={event.id}>
              {event.createdAt.toLocaleString("en-IN")} · {event.eventType} · {event.toStatus}
              {event.actor ? ` · ${event.actor.name}` : ""}
            </li>
          ))}
        </ol>
      </section>
      {actor.permissions.includes("LOGISTICS:MANAGE") && (
        <section className="management-panel">
          <h2>Manage shipment</h2>
          <ShipmentManagement id={shipment.id} status={shipment.status} flow={shipment.flow} />
        </section>
      )}
    </div>
  );
}
