import { StatusBadge } from "@/components/ui/status-badge";
import Link from "next/link";
import { SampleIntake } from "@/components/logistics/sample-intake";
import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { getStaffSample } from "@/server/modules/logistics/service";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePageAccess("SAMPLE:INTAKE");
  const sample = await getStaffSample(getPrisma(), actor.id, (await params).id);
  return (
    <div className="page-container">
      <p className="eyebrow">LAB INTAKE / ACCESSION</p>
      <Link href="/admin/lab-intake">Back to intake</Link>
      <h1>{sample.sampleIdentifier}</h1>
      <p>
        {sample.testName} · {sample.sampleType.name} · <StatusBadge status={sample.status} />
      </p>
      <section className="management-panel">
        <h2>Requirements</h2>
        <p>
          {sample.requiredQuantity ?? "Unspecified"} {sample.quantityUnit ?? ""}
        </p>
        <p>{sample.collectionRequirements ?? "No additional collection instructions."}</p>
      </section>
      <section className="management-panel">
        <SampleIntake id={sample.id} status={sample.status} />
      </section>
      <section className="management-panel">
        <h2>Chain of custody</h2>
        <ol>
          {sample.events?.map((event) => (
            <li key={event.id}>
              {event.createdAt.toLocaleString("en-IN")} · {event.eventType} · {event.toStatus}
              {event.actor ? ` · ${event.actor.name}` : ""}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
