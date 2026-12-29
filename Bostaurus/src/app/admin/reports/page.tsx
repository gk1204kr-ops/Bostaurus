import { StatusBadge } from "@/components/ui/status-badge";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/components/ui/data-table";
import { Icon } from "@/components/ui/icon";
import Link from "next/link";
import { GenerateReportButton } from "@/components/reports/report-actions";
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
      <p className="eyebrow">LABORATORY / LABORATORY REPORT</p>
      <div className="page-title">
        <div>
          <h1>Laboratory Report</h1>
          <p>One immutable, versioned report per accepted sample.</p>
        </div>
      </div>
      <div className="actions">
        <Link className="btn-link" href="/admin/reports?queue=READY_TO_GENERATE">
          Ready to generate
        </Link>
        <Link className="btn-link" href="/admin/reports?queue=AWAITING_VERIFICATION">
          Pending verification
        </Link>
        <Link className="btn-link" href="/admin/reports?queue=VERIFIED">
          Verified
        </Link>
        <Link className="btn-link" href="/admin/reports?queue=PUBLISHED">
          Published
        </Link>
        <Link className="btn-link" href="/admin/reports">
          All reports
        </Link>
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
      <section className="overview-panel management-panel">
        <DataTable
          columns={[
            { key: "primary", label: ready ? "Accession" : "Report" },
            { key: "booking", label: "Booking" },
            { key: "sample", label: "Sample" },
            { key: "zone", label: "Zone", filter: "select" },
            {
              key: "status",
              label: ready ? "Completed tests" : "Status",
              filter: ready ? "text" : "select",
            },
            { key: "action", label: "Action", filter: "none" },
          ] as DataTableColumn[]}
          rows={
            ready
              ? result.readySamples.map((sample): DataTableRow => ({
                  id: sample.id,
                  cells: [
                    sample.accessionNumber ?? "—",
                    sample.booking.bookingNumber,
                    sample.sampleTypeName,
                    sample.zone.name,
                    String(sample.completedTestCount),
                    actor.permissions.includes("REPORT:GENERATE") ? (
                      <GenerateReportButton key="g" sampleId={sample.id} />
                    ) : (
                      "Read only"
                    ),
                  ],
                  filterValues: [
                    sample.accessionNumber ?? "",
                    sample.booking.bookingNumber,
                    sample.sampleTypeName,
                    sample.zone.name,
                    String(sample.completedTestCount),
                    "",
                  ],
                }))
              : result.items.map((report): DataTableRow => {
                  const sampleText = `${report.sample.accessionNumber} · ${report.sample.sampleTypeName}`;
                  return {
                    id: report.id,
                    cells: [
                      <Link key="r" href={`/admin/reports/${report.id}`}>
                        {report.reportNumber}
                      </Link>,
                      report.booking.bookingNumber,
                      sampleText,
                      report.zone.name,
                      <StatusBadge key="s" status={report.status} />,
                      <div key="a" className="actions">
                        <Link href={`/admin/reports/${report.id}`}>
                          <Icon name="eye" className="btn-icon" />
                          <span>Details</span>
                        </Link>
                        {report.currentVersion && (
                          <>
                            <a
                              href={`/api/v1/admin/reports/${report.id}/download?versionId=${encodeURIComponent(report.currentVersion.id)}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <Icon name="eye" className="btn-icon" />
                              <span>Open PDF</span>
                            </a>
                            <a
                              href={`/api/v1/admin/reports/${report.id}/download?versionId=${encodeURIComponent(report.currentVersion.id)}&download=1`}
                              download={`${report.reportNumber}-v${report.currentVersion.versionNumber}.pdf`}
                            >
                              <Icon name="download" className="btn-icon" />
                              <span>Download PDF</span>
                            </a>
                          </>
                        )}
                      </div>,
                    ],
                    filterValues: [
                      report.reportNumber,
                      report.booking.bookingNumber,
                      sampleText,
                      report.zone.name,
                      report.status,
                      "",
                    ],
                  };
                })
          }
          searchPlaceholder="Filter reports by number, accession, booking, sample, or zone…"
          emptyMessage="No report work matches these filters."
          serverPagination={{ pathname: "/admin/reports", ...result.pagination, params: raw }}
        />
      </section>
    </div>
  );
}
