import { requirePageAccess } from "@/server/auth/http";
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
        <h2>Performance Breakdown</h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Domain</th>
                <th>Metric</th>
                <th>Observed Value</th>
              </tr>
            </thead>
            <tbody>
              {analytics.commercial && (
                <>
                  <tr>
                    <td>Commercial</td>
                    <td>Total Bookings</td>
                    <td>{analytics.commercial.bookings}</td>
                  </tr>
                  <tr>
                    <td>Commercial</td>
                    <td>Booking Value</td>
                    <td>₹{analytics.commercial.bookingValue}</td>
                  </tr>
                  <tr>
                    <td>Commercial</td>
                    <td>Verified Revenue</td>
                    <td>₹{analytics.commercial.verifiedRevenue}</td>
                  </tr>
                </>
              )}
              {analytics.samples && (
                <>
                  <tr>
                    <td>Samples</td>
                    <td>Total Samples / Rejection Rate</td>
                    <td>
                      {analytics.samples.total} ({analytics.samples.rejectionRate}% rejected)
                    </td>
                  </tr>
                  <tr>
                    <td>Samples</td>
                    <td>Average Receipt Turnaround</td>
                    <td>
                      {analytics.samples.averageReceiptTurnaroundHours === null
                        ? "—"
                        : `${analytics.samples.averageReceiptTurnaroundHours} h`}
                    </td>
                  </tr>
                </>
              )}
              {analytics.logistics && (
                <tr>
                  <td>Logistics</td>
                  <td>Customer Courier vs Bostaurus Pickup</td>
                  <td>
                    {analytics.logistics.customerCourier} courier /{" "}
                    {analytics.logistics.bostaurusPickup} pickup
                  </td>
                </tr>
              )}
              <tr>
                <td>Laboratory</td>
                <td>Tests Completed / Average Processing</td>
                <td>
                  {analytics.laboratory.completed} completed (
                  {analytics.laboratory.averageProcessingHours === null
                    ? "—"
                    : `${analytics.laboratory.averageProcessingHours} h`}
                  )
                </td>
              </tr>
              <tr>
                <td>Reporting</td>
                <td>Reports Published / Average Turnaround</td>
                <td>
                  {analytics.laboratory.reportsPublished} published (
                  {analytics.laboratory.averageReportTurnaroundHours === null
                    ? "—"
                    : `${analytics.laboratory.averageReportTurnaroundHours} h`}
                  )
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
