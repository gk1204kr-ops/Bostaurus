import { StatusBadge } from "@/components/ui/status-badge";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/components/ui/data-table";
import Link from "next/link";
import { parseInput } from "@/server/api/validation";
import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { labTestQuerySchema } from "@/server/modules/laboratory/schemas";
import { listLabTests } from "@/server/modules/laboratory/service";

type SearchParams = Record<string, string | string[] | undefined>;

export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const actor = await requirePageAccess("LAB_TEST:VIEW");
  const raw = Object.fromEntries(
    Object.entries(await searchParams).map(([key, value]) => [
      key,
      Array.isArray(value) ? value[0] : value,
    ]),
  );
  const query = parseInput(labTestQuerySchema, raw);
  const result = await listLabTests(getPrisma(), actor.id, query);
  return (
    <div className="page-container">
      <p className="eyebrow">LABORATORY / WORK QUEUE</p>
      <div className="page-title">
        <div>
          <h1>Laboratory work queue</h1>
          <p>{actor.globalZoneAccess ? "All active zones" : "Assigned active zones only"}</p>
        </div>
      </div>
      <div className="actions">
        <Link className="btn-link" href="/admin/laboratory?status=QUEUED">
          Work queue
        </Link>
        <Link className="btn-link" href="/admin/laboratory?status=IN_PROGRESS">
          In progress
        </Link>
        <Link className="btn-link" href="/admin/laboratory?status=SUBMITTED_FOR_REVIEW">
          Pending review
        </Link>
        <Link className="btn-link" href="/admin/laboratory?status=COMPLETED">
          Completed
        </Link>
      </div>
      <form className="filter-panel" method="get">
        <label>
          Search
          <input
            name="search"
            defaultValue={query.search}
            placeholder="Accession, booking, test or sample"
          />
        </label>
        <label>
          Status
          <select name="status" defaultValue={query.status ?? ""}>
            <option value="">All</option>
            {["QUEUED", "IN_PROGRESS", "RESULTS_ENTERED", "SUBMITTED_FOR_REVIEW", "COMPLETED"].map(
              (status) => (
                <option key={status}>{status}</option>
              ),
            )}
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
          From
          <input type="date" name="dateFrom" defaultValue={query.dateFrom} />
        </label>
        <label>
          To
          <input type="date" name="dateTo" defaultValue={query.dateTo} />
        </label>
        <div className="filter-actions">
          <button type="submit">Apply filters</button>
          <Link href="/admin/laboratory">Clear</Link>
        </div>
      </form>
      <section className="overview-panel management-panel">
        <DataTable
          columns={[
            { key: "accession", label: "Accession" },
            { key: "booking", label: "Booking" },
            { key: "test", label: "Test" },
            { key: "sampleType", label: "Sample type", filter: "select" },
            { key: "zone", label: "Zone", filter: "select" },
            { key: "status", label: "Status", filter: "select" },
            { key: "created", label: "Created" },
          ] as DataTableColumn[]}
          rows={result.items.map((test): DataTableRow => {
            const testLabel = `${test.bookingItem.testCode} · ${test.bookingItem.testName}`;
            const typeText = test.sampleContext?.sampleTypeName ?? "—";
            const createdText = test.createdAt.toLocaleDateString("en-IN");
            return {
              id: test.id,
              cells: [
                <Link key="a" href={`/admin/laboratory/${test.id}`}>
                  {test.sample.accessionNumber}
                </Link>,
                test.booking.bookingNumber,
                testLabel,
                typeText,
                test.zone.name,
                <StatusBadge key="s" status={test.status} />,
                createdText,
              ],
              filterValues: [
                test.sample.accessionNumber ?? "",
                test.booking.bookingNumber,
                testLabel,
                typeText,
                test.zone.name,
                test.status,
                createdText,
              ],
              sortValues: [
                test.sample.accessionNumber ?? "",
                test.booking.bookingNumber,
                testLabel,
                typeText,
                test.zone.name,
                test.status,
                test.createdAt.getTime(),
              ],
            };
          })}
          searchPlaceholder="Filter lab work by accession, booking, test, or zone…"
          emptyMessage="No laboratory work matches these filters."
          serverPagination={{ pathname: "/admin/laboratory", ...result.pagination, params: raw }}
        />
      </section>
    </div>
  );
}
