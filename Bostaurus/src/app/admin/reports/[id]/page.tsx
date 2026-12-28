import { StatusBadge } from "@/components/ui/status-badge";
import Link from "next/link";
import { ReportWorkflowActions } from "@/components/reports/report-actions";
import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { getStaffReport } from "@/server/modules/reporting/service";

function value(value: string | Date | null | undefined) {
  if (!value) return "—";
  return value instanceof Date ? value.toLocaleString("en-IN") : value;
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePageAccess("REPORT:VIEW");
  const report = await getStaffReport(getPrisma(), actor.id, (await params).id);
  const version = report.currentVersion;
  const snapshot = version?.snapshot;
  return (
    <div className="page-container">
      <p className="eyebrow">LABORATORY / REPORT DETAIL</p>
      <Link href="/admin/reports">Back to report queues</Link>
      <div className="page-title detail-heading">
        <div>
          <h1>{report.reportNumber}</h1>
          <p>
            {report.sample.accessionNumber} · {report.booking.bookingNumber}
          </p>
        </div>
        <StatusBadge status={report.status} />
      </div>
      <div className="detail-grid">
        <section className="management-panel">
          <h2>Customer and sample</h2>
          <p>Customer: {report.customer.fullName}</p>
          <p>Sample: {report.sample.sampleTypeName}</p>
          <p>Accession: {report.sample.accessionNumber}</p>
          <p>Zone: {report.zone.name}</p>
        </section>
        <section className="management-panel">
          <h2>Current version</h2>
          <p>Version: {version?.versionNumber ?? "—"}</p>
          <p>Status: {version?.status.replaceAll("_", " ") ?? "—"}</p>
          <p>Generated: {value(version?.generatedAt)}</p>
          <p>Verified: {value(version?.verifiedAt)}</p>
          <p>Published: {value(version?.publishedAt)}</p>
          {version && (
            <div className="actions">
              <a
                href={`/api/v1/admin/reports/${report.id}/download?versionId=${encodeURIComponent(version.id)}`}
                target="_blank"
                rel="noreferrer"
                className="btn-link"
              >
                Open PDF
              </a>
              <a
                href={`/api/v1/admin/reports/${report.id}/download?versionId=${encodeURIComponent(version.id)}&download=1`}
                download={`${report.reportNumber}-v${version.versionNumber}.pdf`}
                className="btn-link"
              >
                Download current PDF
              </a>
            </div>
          )}
        </section>
      </div>
      <ReportWorkflowActions
        reportId={report.id}
        status={version?.status ?? report.status}
        canVerify={actor.permissions.includes("REPORT:VERIFY")}
        canPublish={actor.permissions.includes("REPORT:PUBLISH")}
        canAmend={actor.permissions.includes("REPORT:GENERATE")}
        hasPublishedVersion={Boolean(report.currentPublishedVersion)}
      />
      {snapshot && (
        <section className="management-panel">
          <h2>Frozen report snapshot</h2>
          <p>
            {snapshot.sample.sampleTypeName} · received {value(snapshot.sample.receivedAt)} ·
            accepted {value(snapshot.sample.acceptedAt)}
          </p>
          {snapshot.tests.map((test) => (
            <div key={test.labTestId} className="report-test-section">
              <h3>
                {test.testName} · version {test.testVersion}
              </h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Parameter</th>
                      <th>Result</th>
                      <th>Unit</th>
                      <th>Reference</th>
                    </tr>
                  </thead>
                  <tbody>
                    {test.results.map((result) => (
                      <tr key={result.parameterCode}>
                        <td>{result.parameterName}</td>
                        <td>{result.displayValue}</td>
                        <td>{result.unit ?? "—"}</td>
                        <td>
                          {result.referenceText ??
                            (result.referenceMin || result.referenceMax
                              ? `${result.referenceMin ?? "—"} to ${result.referenceMax ?? "—"}`
                              : "—")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </section>
      )}
      <section className="management-panel">
        <h2>Version history</h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Version</th>
                <th>Status</th>
                <th>Generated</th>
                <th>Published</th>
                <th>Amendment</th>
                <th>PDF</th>
              </tr>
            </thead>
            <tbody>
              {(report.versions ?? []).map((item) => (
                <tr key={item.id}>
                  <td>{item.versionNumber}</td>
                  <td>{item.status.replaceAll("_", " ")}</td>
                  <td>{value(item.generatedAt)}</td>
                  <td>{value(item.publishedAt)}</td>
                  <td>{item.amendmentReason ?? "Initial version"}</td>
                  <td>
                    <div className="actions">
                      <a
                        href={`/api/v1/admin/reports/${report.id}/download?versionId=${encodeURIComponent(item.id)}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open PDF
                      </a>
                      <a
                        href={`/api/v1/admin/reports/${report.id}/download?versionId=${encodeURIComponent(item.id)}&download=1`}
                        download={`${report.reportNumber}-v${item.versionNumber}.pdf`}
                      >
                        Download PDF
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="management-panel">
        <h2>Report history</h2>
        <ol className="timeline">
          {(report.timeline ?? []).map((event) => (
            <li key={event.id}>
              <time>{event.createdAt.toLocaleString("en-IN")}</time>
              <strong>{event.eventType.replaceAll("_", " ")}</strong>
              <span>{event.actor.name}</span>
              {event.notes && <p>{event.notes}</p>}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
