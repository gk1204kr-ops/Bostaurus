import { StatusBadge } from "@/components/ui/status-badge";
import Link from "next/link";
import { GenerateReportButton } from "@/components/reports/report-actions";
import { PaginationNav } from "@/components/operations/pagination-nav";
import { parseInput } from "@/server/api/validation";
import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { staffReportQuerySchema } from "@/server/modules/reporting/schemas";
import { listStaffReports } from "@/server/modules/reporting/service";

type SearchParams = Record<string, string | string[] | undefined>;

export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const actor = await requirePageAccess("REPORT:VIEW");
  const raw = Object.fromEntries(
    Object.entries(await searchParams).map(([key, value]) => [
      key,
      Array.isArray(value) ? value[0] : value,
    ]),
  );
  const query = parseInput(staffReportQuerySchema, raw);
  const result = await listStaffReports(getPrisma(), actor.id, query);
  const ready = query.queue === "READY_TO_GENERATE";
  return (
    <div className="page-container">
      <p className="eyebrow">LABORATORY / REPORTS</p>
      <div className="page-title">
        <div>
          <h1>Laboratory reports</h1>
          <p>One immutable, versioned report per accepted sample.</p>
        </div>
      </div>
      <div className="actions">
        <Link href="/admin/reports?queue=READY_TO_GENERATE">Ready to generate</Link>
        <Link href="/admin/reports?queue=AWAITING_VERIFICATION">Pending verification</Link>
        <Link href="/admin/reports?queue=VERIFIED">Verified</Link>
        <Link href="/admin/reports?queue=PUBLISHED">Published</Link>
        <Link href="/admin/reports">All reports</Link>
      </div>
      <form className="filter-panel" method="get">
        {query.queue && <input type="hidden" name="queue" value={query.queue} />}
        <label>
          Search
          <input
            name="search"
            defaultValue={query.search}
            placeholder="Report, accession, booking or sample"
          />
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
          <Link href={ready ? "/admin/reports?queue=READY_TO_GENERATE" : "/admin/reports"}>
            Clear
          </Link>
        </div>
      </form>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>{ready ? "Accession" : "Report"}</th>
              <th>Booking</th>
              <th>Sample</th>
              <th>Zone</th>
              <th>{ready ? "Completed tests" : "Status"}</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {ready
              ? result.readySamples.map((sample) => (
                  <tr key={sample.id}>
                    <td>{sample.accessionNumber}</td>
                    <td>{sample.booking.bookingNumber}</td>
                    <td>{sample.sampleTypeName}</td>
                    <td>{sample.zone.name}</td>
                    <td>{sample.completedTestCount}</td>
                    <td>
                      {actor.permissions.includes("REPORT:GENERATE") ? (
                        <GenerateReportButton sampleId={sample.id} />
                      ) : (
                        "Read only"
                      )}
                    </td>
                  </tr>
                ))
              : result.items.map((report) => (
                  <tr key={report.id}>
                    <td>
                      <Link href={`/admin/reports/${report.id}`}>{report.reportNumber}</Link>
                    </td>
                    <td>{report.booking.bookingNumber}</td>
                    <td>
                      {report.sample.accessionNumber} · {report.sample.sampleTypeName}
                    </td>
                    <td>{report.zone.name}</td>
                    <td>
                      <StatusBadge status={report.status} />
                    </td>
                    <td>
                      <div className="actions">
                        <Link href={`/admin/reports/${report.id}`}>Open</Link>
                        {report.currentVersion && (
                          <a
                            href={`/api/v1/admin/reports/${report.id}/download?versionId=${encodeURIComponent(report.currentVersion.id)}`}
                            download
                          >
                            Download PDF
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      {!result.pagination.total && (
        <p className="empty-list">No report work matches these filters.</p>
      )}
      <PaginationNav pathname="/admin/reports" {...result.pagination} params={raw} />
    </div>
  );
}
