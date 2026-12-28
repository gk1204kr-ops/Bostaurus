import { StatusBadge } from "@/components/ui/status-badge";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/components/ui/data-table";
import { Icon } from "@/components/ui/icon";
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
      <section className="overview-panel management-panel">
        <DataTable
          columns={[
            { key: "sample", label: "Sample" },
            { key: "booking", label: "Booking" },
            { key: "test", label: "Test" },
            { key: "status", label: "Status", filter: "select" },
            { key: "condition", label: "Condition" },
            { key: "decision", label: "Decision" },
            { key: "action", label: "Action", filter: "none" },
          ] as DataTableColumn[]}
          rows={result.items.map((sample): DataTableRow => {
            const condText = sample.condition ?? "—";
            const decText = sample.accessionNumber ?? sample.rejectionReason ?? "—";
            return {
              id: sample.id,
              cells: [
                sample.sampleIdentifier,
                sample.bookingNumber,
                sample.testName,
                <StatusBadge key="s" status={sample.status} />,
                condText,
                decText,
                <Link key="a" className="action-pill" href={`/admin/lab-intake/${sample.id}`}>
                  <Icon name="eye" className="btn-icon" />
                  <span>Open intake</span>
                </Link>,
              ],
              filterValues: [
                sample.sampleIdentifier ?? "",
                sample.bookingNumber ?? "",
                sample.testName ?? "",
                sample.status,
                condText,
                decText,
                "",
              ],
            };
          })}
          searchPlaceholder="Filter intake queue by sample, booking, test, or accession…"
          emptyMessage="No samples are in this intake queue."
          serverPagination={{ pathname: "/admin/lab-intake", ...result.pagination, params: raw }}
        />
      </section>
    </div>
  );
}
