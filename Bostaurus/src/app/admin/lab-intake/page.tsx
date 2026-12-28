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
  const effective =
    query.queue || query.status ? query : { ...query, queue: "AWAITING_VERIFICATION" as const };
  const result = await listStaffSamples(
    getPrisma(),
    actor.id,
    effective.page,
    effective.pageSize,
    effective.status,
    effective,
  );
  return (
    <div className="page-container">
      <p className="eyebrow">OPERATIONS / LAB INTAKE</p>
      <h1>Lab intake</h1>
      <p>Record receipt, then accept and accession or reject each sample.</p>
      <form className="filter-panel" method="get">
        <label>
          Search
          <input
            name="search"
            defaultValue={effective.search}
            placeholder="Sample, accession, booking or test"
          />
        </label>
        <label>
          Queue
          <select name="queue" defaultValue={effective.queue ?? ""}>
            <option value="EXPECTED">Pending receipt</option>
            <option value="AWAITING_VERIFICATION">Pending decision</option>
            <option value="RECENT_DECISIONS">Recent decisions</option>
          </select>
        </label>
        <label>
          Zone
          <select name="zoneId" defaultValue={effective.zoneId ?? ""}>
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
          <Link href="/admin/lab-intake">Default queue</Link>
        </div>
      </form>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Sample</th>
              <th>Booking</th>
              <th>Test</th>
              <th>Status</th>
              <th>Condition</th>
              <th>Decision</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {result.items.map((sample) => (
              <tr key={sample.id}>
                <td>{sample.sampleIdentifier}</td>
                <td>{sample.bookingNumber}</td>
                <td>{sample.testName}</td>
                <td>
                  <StatusBadge status={sample.status} />
                </td>
                <td>{sample.condition ?? "—"}</td>
                <td>{sample.accessionNumber ?? sample.rejectionReason ?? "—"}</td>
                <td>
                  <Link href={`/admin/lab-intake/${sample.id}`}>Open intake</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!result.items.length && <p className="empty-list">No samples are in this intake queue.</p>}
      <PaginationNav pathname="/admin/lab-intake" {...result.pagination} params={raw} />
    </div>
  );
}
