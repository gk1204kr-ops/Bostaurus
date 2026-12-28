import { StatusBadge } from "@/components/ui/status-badge";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/components/ui/data-table";
import Link from "next/link";
import { parseInput } from "@/server/api/validation";
import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { listStaffSamples } from "@/server/modules/logistics/service";
import { sampleOperationsQuerySchema } from "@/server/modules/operations/schemas";

type SearchParams = Record<string, string | string[] | undefined>;
export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const actor = await requirePageAccess("SAMPLE:INTAKE");
  const raw = Object.fromEntries(
    Object.entries(await searchParams).map(([key, value]) => [
      key,
      Array.isArray(value) ? value[0] : value,
    ]),
  );
  const query = parseInput(sampleOperationsQuerySchema, raw);
  const result = await listStaffSamples(
    getPrisma(),
    actor.id,
    query.page,
    query.pageSize,
    query.status,
    query,
  );
  return (
    <div className="page-container">
      <p className="eyebrow">OPERATIONS / SAMPLES</p>
      <h1>Samples</h1>
      <form className="filter-panel" method="get">
        <label>
          Search
          <input
            name="search"
            defaultValue={query.search}
            placeholder="Sample, accession, booking or test"
          />
        </label>
        <label>
          Status
          <select name="status" defaultValue={query.status ?? ""}>
            <option value="">All</option>
            {["EXPECTED", "RECEIVED", "ACCEPTED", "REJECTED"].map((status) => (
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
        <div className="filter-actions">
          <button type="submit">Apply filters</button>
          <Link href="/admin/samples">Clear</Link>
        </div>
      </form>
      <section className="overview-panel management-panel">
        <DataTable
          columns={[
            { key: "sample", label: "Sample" },
            { key: "booking", label: "Booking" },
            { key: "test", label: "Test" },
            { key: "type", label: "Type", filter: "select" },
            { key: "status", label: "Status", filter: "select" },
            { key: "received", label: "Received" },
            { key: "accession", label: "Accession" },
            { key: "zone", label: "Zone", filter: "select" },
          ] as DataTableColumn[]}
          rows={result.items.map((sample): DataTableRow => {
            const receivedText = sample.receivedAt?.toLocaleString("en-IN") ?? "—";
            const accessionText = sample.accessionNumber ?? "—";
            const zoneText = sample.zone?.name ?? "—";
            return {
              id: sample.id,
              cells: [
                <Link key="sa" href={`/admin/lab-intake/${sample.id}`}>
                  {sample.sampleIdentifier}
                </Link>,
                sample.bookingNumber,
                sample.testName,
                sample.sampleType.name,
                <span key="st">
                  <StatusBadge status={sample.status} />
                  {sample.status === "REJECTED" && (
                    <span className="exception exception-critical">Rejected</span>
                  )}
                </span>,
                receivedText,
                accessionText,
                zoneText,
              ],
              filterValues: [
                sample.sampleIdentifier ?? "",
                sample.bookingNumber ?? "",
                sample.testName ?? "",
                sample.sampleType.name,
                sample.status,
                receivedText,
                accessionText,
                zoneText,
              ],
              sortValues: [
                sample.sampleIdentifier ?? "",
                sample.bookingNumber ?? "",
                sample.testName ?? "",
                sample.sampleType.name,
                sample.status,
                sample.receivedAt?.getTime() ?? 0,
                accessionText,
                zoneText,
              ],
            };
          })}
          searchPlaceholder="Filter samples by ID, booking, test, accession, or zone…"
          emptyMessage="No samples match these filters."
          serverPagination={{ pathname: "/admin/samples", ...result.pagination, params: raw }}
        />
      </section>
    </div>
  );
}
