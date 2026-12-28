import { requirePageAccess } from "@/server/auth/http";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/components/ui/data-table";
import { getPrisma } from "@/server/db/prisma";
import { analyticsQuerySchema } from "@/server/modules/analytics/schemas";
import { getOperationalAnalytics } from "@/server/modules/analytics/service";

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requirePageAccess("ANALYTICS:VIEW");
  const params = await searchParams;
  const query = analyticsQuerySchema.parse(
    Object.fromEntries(Object.entries(params).filter(([, value]) => typeof value === "string")),
  );
  const analytics = await getOperationalAnalytics(getPrisma(), actor.id, query);
  const metrics = [
    ...(analytics.commercial
      ? [
          ["Bookings", analytics.commercial.bookings],
          ["Booking value", `₹${analytics.commercial.bookingValue}`],
          ["Verified revenue", `₹${analytics.commercial.verifiedRevenue}`],
          ["Payments succeeded", analytics.commercial.paymentsSucceeded],
          ["Payments failed", analytics.commercial.paymentsFailed],
        ]
      : []),
    ...(analytics.samples
      ? [
          ["Samples", analytics.samples.total],
          ["Sample rejection rate", `${analytics.samples.rejectionRate}%`],
          [
            "Average receipt",
            analytics.samples.averageReceiptTurnaroundHours === null
              ? "—"
              : `${analytics.samples.averageReceiptTurnaroundHours} h`,
          ],
        ]
      : []),
    ["Lab tests completed", analytics.laboratory.completed],
    [
      "Average lab processing",
      analytics.laboratory.averageProcessingHours === null
        ? "—"
        : `${analytics.laboratory.averageProcessingHours} h`,
    ],
    ["Reports published", analytics.laboratory.reportsPublished],
    [
      "Average report turnaround",
      analytics.laboratory.averageReportTurnaroundHours === null
        ? "—"
        : `${analytics.laboratory.averageReportTurnaroundHours} h`,
    ],
  ];
  return (
    <div className="page-container">
      <p className="eyebrow">OPERATIONAL ANALYTICS</p>
      <div className="page-title">
        <div>
          <h1>V1 performance</h1>
          <p>
            {analytics.scope.replaceAll("_", " ")} · {analytics.from.toLocaleDateString("en-IN")} to{" "}
            {analytics.to.toLocaleDateString("en-IN")}
          </p>
        </div>
      </div>
      <form className="filter-bar">
        <label>
          From
          <input type="date" name="dateFrom" defaultValue={query.dateFrom} />
        </label>
        <label>
          To
          <input type="date" name="dateTo" defaultValue={query.dateTo} />
        </label>
        <label>
          Zone
          <select name="zoneId" defaultValue={query.zoneId ?? ""}>
            <option value="">All permitted zones</option>
            {analytics.zones.map((zone) => (
              <option key={zone.id} value={zone.id}>
                {zone.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit">Apply</button>
      </form>
      <section className="metric-grid">
        {metrics.map(([label, value]) => (
          <article className="metric-card metric-neutral" key={String(label)}>
            <strong>{value}</strong>
            <span>{label}</span>
          </article>
        ))}
      </section>
      <section className="overview-panel management-panel">
        <DataTable
          title="Performance Breakdown"
          subtitle="Filter operational KPIs by domain or metric name."
          columns={[
            { key: "domain", label: "Domain", filter: "select" },
            { key: "metric", label: "Metric" },
            { key: "value", label: "Observed Value" },
          ] as DataTableColumn[]}
          rows={[
            ...(analytics.commercial
              ? [
                  ["Commercial", "Total Bookings", String(analytics.commercial.bookings)],
                  ["Commercial", "Booking Value", `₹${analytics.commercial.bookingValue}`],
                  ["Commercial", "Verified Revenue", `₹${analytics.commercial.verifiedRevenue}`],
                ]
              : []),
            ...(analytics.samples
              ? [
                  [
                    "Samples",
                    "Total Samples / Rejection Rate",
                    `${analytics.samples.total} (${analytics.samples.rejectionRate}% rejected)`,
                  ],
                  [
                    "Samples",
                    "Average Receipt Turnaround",
                    analytics.samples.averageReceiptTurnaroundHours === null
                      ? "—"
                      : `${analytics.samples.averageReceiptTurnaroundHours} h`,
                  ],
                ]
              : []),
            ...(analytics.logistics
              ? [
                  [
                    "Logistics",
                    "Customer Courier vs Bostaurus Pickup",
                    `${analytics.logistics.customerCourier} courier / ${analytics.logistics.bostaurusPickup} pickup`,
                  ],
                ]
              : []),
            [
              "Laboratory",
              "Tests Completed / Average Processing",
              `${analytics.laboratory.completed} completed (${
                analytics.laboratory.averageProcessingHours === null
                  ? "—"
                  : `${analytics.laboratory.averageProcessingHours} h`
              })`,
            ],
            [
              "Reporting",
              "Reports Published / Average Turnaround",
              `${analytics.laboratory.reportsPublished} published (${
                analytics.laboratory.averageReportTurnaroundHours === null
                  ? "—"
                  : `${analytics.laboratory.averageReportTurnaroundHours} h`
              })`,
            ],
          ].map(
            ([domain, metric, val], idx): DataTableRow => ({
              id: `${domain}-${idx}`,
              cells: [domain, metric, val],
              filterValues: [domain, metric, val],
            }),
          )}
          searchPlaceholder="Filter metrics…"
        />
      </section>
    </div>
  );
}
