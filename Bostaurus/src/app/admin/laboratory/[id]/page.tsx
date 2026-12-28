import { StatusBadge } from "@/components/ui/status-badge";
import Link from "next/link";
import { ResultWorkspace } from "@/components/laboratory/result-workspace";
import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { getLabTest } from "@/server/modules/laboratory/service";

function display(value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  if (value instanceof Date) return value.toLocaleString("en-IN");
  return String(value);
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePageAccess("LAB_TEST:VIEW");
  const test = await getLabTest(getPrisma(), actor.id, (await params).id);
  const context = test.sampleContext;
  return (
    <div className="page-container">
      <p className="eyebrow">LABORATORY / TEST DETAIL</p>
      <Link href="/admin/laboratory">Back to work queue</Link>
      <div className="page-title detail-heading">
        <div>
          <h1>{test.bookingItem.testName}</h1>
          <p>
            {test.sample.accessionNumber} · {test.booking.bookingNumber}
          </p>
        </div>
        <StatusBadge status={test.status} />
      </div>
      <div className="detail-grid">
        <section className="management-panel">
          <h2>Test and booking</h2>
          <p>
            <strong>{test.bookingItem.testCode}</strong> · frozen version{" "}
            {test.bookingItem.testVersion}
          </p>
          <p>Booking {test.booking.bookingNumber}</p>
          <p>Customer: {test.customer.fullName}</p>
          <p>Zone: {test.zone.name}</p>
        </section>
        <section className="management-panel">
          <h2>Frozen sample context</h2>
          <p>
            {context?.sampleIdentifier} · {context?.sampleTypeName}
          </p>
          <p>Accession: {context?.accessionNumber}</p>
          <p>Barcode: {context?.barcode}</p>
          <p>
            Condition: {display(context?.condition)} · Container:{" "}
            {display(context?.specimenContainer)}
          </p>
          <p>
            Received: {display(context?.receivedQuantity)} {display(context?.quantityUnit)}
          </p>
          <p>Accepted: {display(context?.acceptedAt)}</p>
        </section>
      </div>
      <ResultWorkspace
        id={test.id}
        status={test.status}
        parameters={test.parameters}
        canStart={actor.permissions.includes("LAB_TEST:START")}
        canEdit={actor.permissions.includes("LAB_RESULT:EDIT")}
        canSubmit={actor.permissions.includes("LAB_RESULT:SUBMIT")}
        canReview={actor.permissions.includes("LAB_RESULT:REVIEW")}
      />
      <section className="management-panel">
        <h2>Laboratory timeline</h2>
        <ol className="timeline">
          {test.timeline.map((event) => (
            <li key={event.id}>
              <time>{event.createdAt.toLocaleString("en-IN")}</time>
              <strong>{event.eventType.replaceAll("_", " ")}</strong>
              <span>
                {event.actor.name}
                {event.toStatus ? ` · ${event.toStatus.replaceAll("_", " ")}` : ""}
              </span>
              {event.notes && <p>{event.notes}</p>}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
