import Link from "next/link";
import Image from "next/image";
import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { getAdminDashboard } from "@/server/modules/dashboard/service";
import { BookingOverview, DonutChart, StatusBars } from "@/components/dashboard/charts";
import { Icon, type IconName } from "@/components/ui/icon";
import { StatusBadge } from "@/components/ui/status-badge";
import type { ReactNode } from "react";

function Heading({
  title,
  href,
  children,
}: {
  title: string;
  href?: string;
  children?: ReactNode;
}) {
  return (
    <div className="card-heading">
      <h2>
        {title}
        {children}
      </h2>
      {href && (
        <Link href={href}>
          View all <Icon name="chevron" />
        </Link>
      )}
    </div>
  );
}
function Empty({ children }: { children: ReactNode }) {
  return <p className="empty-list">{children}</p>;
}
function age(date: Date, now: Date) {
  const minutes = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 60000));
  return minutes < 1
    ? "Just now"
    : minutes < 60
      ? `${minutes}m ago`
      : minutes < 1440
        ? `${Math.floor(minutes / 60)}h ago`
        : `${Math.floor(minutes / 1440)}d ago`;
}

export const maxDuration = 30;

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requirePageAccess("DASHBOARD:VIEW");
  const params = await searchParams;
  const days = params.days === "30" ? 30 : params.days === "90" ? 90 : 7;
  const data = await getAdminDashboard(getPrisma(), actor.id, days, actor);
  const { allowed } = data;
  const actions: { label: string; href: string; icon: IconName; show: boolean }[] = [
    { label: "View Bookings", href: "/admin/bookings", icon: "bookings", show: allowed.bookings },
    {
      label: "Review Pickup Requests",
      href: "/admin/pickup-requests",
      icon: "pickup",
      show: allowed.logistics,
    },
    { label: "Manage Samples", href: "/admin/samples", icon: "samples", show: allowed.samples },
    {
      label: "Lab Work Queue",
      href: "/admin/laboratory",
      icon: "laboratory",
      show: allowed.laboratory,
    },
    { label: "Review Reports", href: "/admin/reports", icon: "reports", show: allowed.reports },
  ];
  return (
    <div className="page-container dashboard-page">
      <div className="page-title dashboard-welcome">
        <div>
          <h1>Welcome Back, {actor.name.split(" ")[0]}!</h1>
          <p>Here’s what’s happening with your laboratory today.</p>
        </div>
        <span className="scope-note">{data.scope} · Live overview</span>
      </div>
      <div className="dashboard-grid">
        <div className="dashboard-main">
          <section className="dashboard-stats" aria-label="Laboratory overview">
            {data.metrics.map((metric) => (
              <Link className="metric-card" href={metric.href} key={metric.label}>
                <span className="metric-icon">
                  <Icon name={metric.icon} />
                </span>
                <span className="metric-content">
                  <span className="metric-label">{metric.label}</span>
                  <strong>{metric.value.toLocaleString("en-IN")}</strong>
                  <small>{metric.note}</small>
                </span>
              </Link>
            ))}
          </section>
          {allowed.bookings ? (
            <div className="dashboard-pair">
              <BookingOverview series={data.bookingSeries} days={days} />
              <section className="dashboard-card">
                <Heading title="Test Categories" />
                <DonutChart
                  data={data.categories}
                  totalLabel="Booked tests"
                  emptyLabel="No booked tests yet."
                />
              </section>
            </div>
          ) : (
            <div className="dashboard-pair">
              {allowed.samples && (
                <section className="dashboard-card">
                  <Heading title="Sample Pipeline" href="/admin/samples" />
                  <StatusBars
                    data={data.samples}
                    states={["EXPECTED", "RECEIVED", "ACCEPTED", "REJECTED"]}
                  />
                </section>
              )}
              {allowed.laboratory && (
                <section className="dashboard-card">
                  <Heading title="Lab Workflow" href="/admin/laboratory" />
                  <StatusBars
                    data={data.laboratory}
                    states={[
                      "QUEUED",
                      "IN_PROGRESS",
                      "RESULTS_ENTERED",
                      "SUBMITTED_FOR_REVIEW",
                      "COMPLETED",
                      "CANCELLED",
                    ]}
                  />
                </section>
              )}
            </div>
          )}
          <div className="dashboard-pair">
            <section className="dashboard-card zone-card">
              <Heading title="Zone Operations" />
              {data.zones.length ? (
                <div className="table-scroll dashboard-table">
                  <table>
                    <caption className="sr-only">
                      Up to six zones, ordered by active workload
                    </caption>
                    <thead>
                      <tr>
                        <th>Zone</th>
                        {allowed.bookings && <th>Bookings</th>}
                        {allowed.logistics && (
                          <>
                            <th>Pickups</th>
                            <th>Shipments</th>
                          </>
                        )}
                        {allowed.samples && <th>Intake</th>}
                        {allowed.laboratory && <th>Lab work</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {data.zones.map((zone) => (
                        <tr key={zone.id}>
                          <td>{zone.name}</td>
                          {allowed.bookings && (
                            <td>
                              <Link
                                href={`/admin/bookings?zoneId=${zone.id}`}
                                aria-label={`View bookings in ${zone.name}`}
                              >
                                {zone.activeBookings}
                              </Link>
                            </td>
                          )}
                          {allowed.logistics && (
                            <>
                              <td>
                                <Link href={`/admin/pickup-requests?zoneId=${zone.id}`}>
                                  {zone.pickups}
                                </Link>
                              </td>
                              <td>
                                <Link href={`/admin/shipments?zoneId=${zone.id}`}>
                                  {zone.shipments}
                                </Link>
                              </td>
                            </>
                          )}
                          {allowed.samples && (
                            <td>
                              <Link href={`/admin/samples?zoneId=${zone.id}`}>
                                {zone.awaitingIntake}
                              </Link>
                            </td>
                          )}
                          {allowed.laboratory && (
                            <td>
                              <Link href={`/admin/laboratory?zoneId=${zone.id}`}>
                                {zone.labWorkload}
                              </Link>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty>No zones available in your scope.</Empty>
              )}
              <p className="task-note">Active workload · Up to 6 busiest zones</p>
            </section>
            {allowed.samples && (
              <section className="dashboard-card recent-samples-card">
                <Heading title="Recent Samples" href="/admin/samples" />
                {data.recentSamples.length ? (
                  <div className="table-scroll dashboard-table">
                    <table>
                      <thead>
                        <tr>
                          <th>Sample ID</th>
                          <th>Customer / Test</th>
                          <th>Status</th>
                          <th>
                            <span className="sr-only">Details</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.recentSamples.map((sample) => (
                          <tr key={sample.id}>
                            <td>
                              <Link href={`/admin/lab-intake/${sample.id}`}>
                                {sample.accessionNumber ?? sample.sampleIdentifier}
                              </Link>
                            </td>
                            <td>
                              {sample.booking.customer.customerProfile?.fullName ??
                                sample.booking.customer.name}
                              <small>{sample.bookingItem.testNameSnapshot}</small>
                            </td>
                            <td>
                              <StatusBadge status={sample.status} />
                            </td>
                            <td>
                              <Link
                                href={`/admin/lab-intake/${sample.id}`}
                                aria-label={`View ${sample.sampleIdentifier}`}
                              >
                                <Icon name="chevron" />
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Empty>New samples will appear here when bookings are confirmed.</Empty>
                )}
              </section>
            )}
          </div>
        </div>
        <aside className="dashboard-rail" aria-label="Actions and activity">
          <section className="dashboard-card">
            <Heading title="Quick Actions" />
            <div className="quick-actions">
              {actions
                .filter((action) => action.show)
                .map((action) => (
                  <Link href={action.href} className="quick-action" key={action.href}>
                    <span className="action-icon">
                      <Icon name={action.icon} />
                    </span>
                    {action.label}
                    <Icon name="chevron" />
                  </Link>
                ))}
            </div>
          </section>
          <section className="dashboard-card">
            <Heading title="Recent Activity" />
            {data.activity.length ? (
              <ol className="activity-feed">
                {data.activity.map((event) => (
                  <li key={event.id}>
                    <Link className="activity-item" href={event.href}>
                      <span className="action-icon">
                        <Icon name={event.icon} />
                      </span>
                      <span className="activity-copy">
                        <strong>{event.title}</strong>
                        <small>{event.reference}</small>
                      </span>
                      <time
                        dateTime={event.at.toISOString()}
                        title={
                          event.at.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) + " IST"
                        }
                      >
                        {age(event.at, data.generatedAt)}
                      </time>
                    </Link>
                  </li>
                ))}
              </ol>
            ) : (
              <Empty>No recent activity in your scope.</Empty>
            )}
          </section>
        </aside>
      </div>
      <div className="dashboard-bottom">
        <section className="dashboard-card tasks-card">
          <Heading title="Pending Tasks">
            <span className="task-count">{data.tasks.length}</span>
          </Heading>
          {data.tasks.length ? (
            <div className="table-scroll dashboard-table">
              <table>
                <thead>
                  <tr>
                    <th>Task</th>
                    <th>Customer / Reference</th>
                    <th>Booking</th>
                    <th>Created</th>
                    <th>Priority</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {data.tasks.map((task) => (
                    <tr key={task.id}>
                      <td>{task.title}</td>
                      <td>{task.reference}</td>
                      <td>{task.bookingNumber}</td>
                      <td>
                        <time
                          dateTime={task.createdAt.toISOString()}
                          title={task.createdAt.toISOString()}
                        >
                          {task.createdAt.toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            timeZone: "UTC",
                          })}
                        </time>
                      </td>
                      <td>
                        <StatusBadge status={task.priority} />
                      </td>
                      <td>
                        <Link
                          className="text-action"
                          href={task.href}
                          aria-label={`${task.title}: ${task.bookingNumber}`}
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>You’re all caught up. No pending records in your scope.</Empty>
          )}
          <p className="task-note">
            Up to 7 records · Priority: shipment exception or created over 7 days ago = high; over 2
            days = medium. Actions follow your role permissions.
          </p>
        </section>
        <section className="dashboard-card brand-card" aria-label="Bostaurus Lab">
          <h2>
            Smarter Testing.
            <br />
            Healthier Agriculture.
          </h2>
          <p>Reliable lab testing and sample management for a healthier tomorrow.</p>
          <Image
            className="brand-logo"
            src="/brand/bostaurus-logo-supplied.png"
            alt="Bostaurus Lab — BosTaurus Life Science Private Limited"
            width={1254}
            height={1254}
            unoptimized
          />
          <Icon name="leaf" className="brand-botanical" />
        </section>
      </div>
      <section className="dashboard-insights" aria-label="Operational status distributions">
        {allowed.payments && (
          <section className="dashboard-card insight-card">
            <Heading title="Payment Status" href="/admin/payments" />
            <DonutChart
              data={data.payments}
              totalLabel="Attempts"
              emptyLabel="No payment attempts yet."
            />
          </section>
        )}
        {allowed.logistics && (
          <>
            <section className="dashboard-card insight-card">
              <Heading title="Shipment Status" href="/admin/shipments" />
              <StatusBars
                data={data.shipments}
                states={[
                  "PICKUP_REQUESTED",
                  "PICKUP_SCHEDULED",
                  "PICKED_UP",
                  "IN_TRANSIT",
                  "DELIVERED",
                  "EXCEPTION",
                  "RECEIVED",
                  "CANCELLED",
                ]}
              />
            </section>
            <section className="dashboard-card insight-card">
              <Heading title="Logistics Modes" />
              <DonutChart
                data={data.logisticsModes}
                totalLabel="Shipments"
                emptyLabel="No shipments yet."
              />
            </section>
          </>
        )}
        {allowed.bookings && allowed.samples && (
          <section className="dashboard-card insight-card">
            <Heading title="Sample Pipeline" href="/admin/samples" />
            <StatusBars
              data={data.samples}
              states={["EXPECTED", "RECEIVED", "ACCEPTED", "REJECTED"]}
            />
          </section>
        )}
        {allowed.bookings && allowed.laboratory && (
          <section className="dashboard-card insight-card">
            <Heading title="Lab Workflow" href="/admin/laboratory" />
            <StatusBars
              data={data.laboratory}
              states={[
                "QUEUED",
                "IN_PROGRESS",
                "RESULTS_ENTERED",
                "SUBMITTED_FOR_REVIEW",
                "COMPLETED",
                "CANCELLED",
              ]}
            />
          </section>
        )}
        {allowed.reports && (
          <section className="dashboard-card insight-card">
            <Heading title="Report Status" href="/admin/reports" />
            <StatusBars
              data={data.reports}
              states={["AWAITING_VERIFICATION", "VERIFIED", "PUBLISHED", "SUPERSEDED"]}
            />
          </section>
        )}
      </section>
      <details className="queue-section">
        <summary>Operational queues</summary>
        <div className="queue-links">
          {data.queues.map((queue) => (
            <Link href={queue.href} key={queue.label}>
              <span>{queue.label}</span>
              <strong>{queue.value}</strong>
            </Link>
          ))}
        </div>
      </details>
      <p className="preview-note">
        Updated {data.generatedAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST ·
        All-time totals and current states unless a date range is shown. Only records in your
        authorized scope.
      </p>
    </div>
  );
}
