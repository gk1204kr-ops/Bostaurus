import { StatusBadge } from "@/components/ui/status-badge";
import { PaginationNav } from "@/components/operations/pagination-nav";
import Link from "next/link";
import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { listStaffPayments } from "@/server/modules/payment/service";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requirePageAccess("PAYMENT:VIEW");
  const params = await searchParams;
  const raw = Object.fromEntries(
    Object.entries(params).filter(([, value]) => typeof value === "string"),
  ) as Record<string, string | undefined>;
  const page = Math.max(1, Number.parseInt(raw.page ?? "1", 10) || 1);
  const pageSize = Math.min(100, Math.max(5, Number.parseInt(raw.pageSize ?? "20", 10) || 20));
  const result = await listStaffPayments(getPrisma(), actor.id, page, pageSize);
  return (
    <div className="page-container">
      <p className="eyebrow">PAYMENT RECONCILIATION</p>
      <h1>Payments</h1>
      <p>
        Read-only attempts for {actor.globalZoneAccess ? "all zones" : "your assigned zones"}.
        Pending and exception records need follow-up before fulfilment.
      </p>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Booking</th>
              <th>Customer</th>
              <th>Zone</th>
              <th>Provider</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Order / payment</th>
              <th>Created</th>
              <th>Verified</th>
            </tr>
          </thead>
          <tbody>
            {result.items.map((payment) => (
              <tr key={payment.id}>
                <td>
                  <Link href={"/admin/payments/" + payment.id}>{payment.bookingNumber}</Link>
                </td>
                <td>{payment.customer?.fullName}</td>
                <td>{payment.zone.name}</td>
                <td>{payment.provider}</td>
                <td>
                  {payment.currency} {payment.amount}
                </td>
                <td>
                  <StatusBadge status={payment.status} />
                  {payment.exception ? " — EXCEPTION" : ""}
                </td>
                <td>
                  {payment.providerOrderId ?? "Pending order"}
                  <br />
                  {payment.providerPaymentId ?? ""}
                </td>
                <td>{payment.createdAt.toLocaleString("en-IN")}</td>
                <td>{payment.verifiedAt?.toLocaleString("en-IN") ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {result.items.length === 0 && <p>No payment attempts are visible in your zones yet.</p>}
      <PaginationNav pathname="/admin/payments" {...result.pagination} params={raw} />
    </div>
  );
}
