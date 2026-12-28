import { StatusBadge } from "@/components/ui/status-badge";
import Link from "next/link";
import { PaginationNav } from "@/components/operations/pagination-nav";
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
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Sample</th>
              <th>Booking</th>
              <th>Test</th>
              <th>Type</th>
              <th>Status</th>
              <th>Received</th>
              <th>Accession</th>
              <th>Zone</th>
            </tr>
          </thead>
          <tbody>
            {result.items.map((sample) => (
              <tr key={sample.id}>
                <td>
                  <Link href={`/admin/lab-intake/${sample.id}`}>{sample.sampleIdentifier}</Link>
                </td>
                <td>{sample.bookingNumber}</td>
                <td>{sample.testName}</td>
                <td>{sample.sampleType.name}</td>
                <td>
                  <StatusBadge status={sample.status} />
                  {sample.status === "REJECTED" && (
                    <span className="exception exception-critical">Rejected</span>
                  )}
                </td>
                <td>{sample.receivedAt?.toLocaleString("en-IN") ?? "—"}</td>
                <td>{sample.accessionNumber ?? "—"}</td>
                <td>{sample.zone?.name ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!result.items.length && <p className="empty-list">No samples match these filters.</p>}
      <PaginationNav pathname="/admin/samples" {...result.pagination} params={raw} />
    </div>
  );
}
