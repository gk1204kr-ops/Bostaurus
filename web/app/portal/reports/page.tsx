"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PortalNav } from "@/components/portal-nav";
import { extractPortalError, portalRequest } from "@/lib/portal";

type CustomerReportItem = {
  id: string;
  reportNumber: string;
  bookingNumber: string;
  sample: { sampleTypeName: string; accessionNumber: string | null };
  booking: { bookingNumber: string };
  currentPublishedVersion: {
    versionNumber: number;
    publishedAt: string;
    snapshot?: {
      tests?: Array<{
        testCode: string;
        testName: string;
        results: Array<{
          parameterName: string;
          displayValue: string;
          unit: string | null;
          referenceMin: string | null;
          referenceMax: string | null;
          referenceText: string | null;
        }>;
      }>;
    };
  };
};

export default function PortalReportsPage() {
  const [reports, setReports] = useState<CustomerReportItem[]>([]);
  const [selected, setSelected] = useState<CustomerReportItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void (async () => {
      setLoading(true);
      try {
        const res = await portalRequest<{ items: CustomerReportItem[] }>("/reports?page=1&pageSize=30");
        if (!res.success) {
          if (res.error?.code === "AUTHENTICATION_REQUIRED") {
            setUnauth(true);
            return;
          }
          setError(extractPortalError(res, "Unable to load published reports."));
          return;
        }
        setReports(res.data?.items ?? []);
      } catch {
        setError("Network error while loading reports.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function inspectReport(id: string) {
    const res = await portalRequest<CustomerReportItem>(`/reports/${encodeURIComponent(id)}`);
    if (res.success && res.data) {
      setSelected(res.data);
    }
  }

  return (
    <main className="content-section shell portal-shell">
      <div className="portal-card">
        <PortalNav />
        <div className="section-heading-line" style={{ marginBottom: 16 }}>
          <div>
            <p className="portal-eyebrow">VERIFIED CERTIFICATES</p>
            <h1>My Laboratory Reports</h1>
          </div>
          <Link className="outline-button" href="/portal/bookings">
            View My Bookings
          </Link>
        </div>

        {loading ? (
          <p>Loading your reports…</p>
        ) : unauth ? (
          <div className="portal-empty">
            <h3>Sign in to view &amp; download your reports</h3>
            <p>Only authorized published laboratory reports for your account are shown here.</p>
            <Link className="primary-button" href="/portal/login?next=/portal/reports">
              Sign In to Customer Portal
            </Link>
          </div>
        ) : error ? (
          <p className="form-feedback error" role="alert">{error}</p>
        ) : reports.length === 0 ? (
          <div className="portal-empty">
            <h3>No published reports yet</h3>
            <p>Once laboratory testing &amp; verification finish, your digital PDF reports appear here.</p>
            <Link className="primary-button" href="/services">
              Browse Tests
            </Link>
          </div>
        ) : (
          <div>
            {reports.map((report) => {
              const ver = report.currentPublishedVersion;
              const filename = `${report.reportNumber}-v${ver.versionNumber}.pdf`;
              return (
                <article key={report.id} className="portal-list-row">
                  <div>
                    <div className="inline-actions" style={{ marginBottom: 4 }}>
                      <strong>{report.reportNumber}</strong>
                      <span className="status-pill is-success">v{ver.versionNumber} Published</span>
                    </div>
                    <small>
                      {report.sample.sampleTypeName} · Accession {report.sample.accessionNumber ?? "—"} ·
                      Booking {report.booking.bookingNumber}
                    </small>
                    <small>
                      Published {new Date(ver.publishedAt).toLocaleDateString("en-IN")}
                    </small>
                  </div>
                  <div className="inline-actions">
                    <button
                      type="button"
                      className="view-detail-btn"
                      onClick={() => void inspectReport(report.id)}
                    >
                      Report Details
                    </button>
                    <a
                      className="outline-button"
                      href={`/api/portal/reports/${encodeURIComponent(report.id)}/download?preview=1`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open PDF
                    </a>
                    <a
                      className="primary-button"
                      href={`/api/portal/reports/${encodeURIComponent(report.id)}/download?download=1`}
                      download={filename}
                    >
                      Download PDF
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {selected && (
          <div className="portal-result-box" style={{ marginTop: 20 }}>
            <div className="section-heading-line">
              <h3>
                {selected.reportNumber} (v{selected.currentPublishedVersion.versionNumber})
              </h3>
              <button type="button" className="view-detail-btn" onClick={() => setSelected(null)}>
                Close
              </button>
            </div>
            {(selected.currentPublishedVersion.snapshot?.tests ?? []).map((t) => (
              <div key={t.testCode} style={{ marginTop: 12 }}>
                <strong>{t.testName}</strong>
                <ul>
                  {t.results.map((r) => (
                    <li key={r.parameterName}>
                      {r.parameterName}: <strong>{r.displayValue}</strong> {r.unit ?? ""}{" "}
                      <small>
                        (Ref:{" "}
                        {r.referenceText ??
                          (r.referenceMin || r.referenceMax
                            ? `${r.referenceMin ?? "—"} to ${r.referenceMax ?? "—"}`
                            : "—")}
                        )
                      </small>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
