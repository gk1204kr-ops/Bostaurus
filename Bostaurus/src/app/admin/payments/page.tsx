import { StatusBadge } from "@/components/ui/status-badge";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/components/ui/data-table";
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
  const allowedStatuses = new Set(["CREATED", "PENDING", "PAID", "FAILED"]);
  const status =
    raw.status && allowedStatuses.has(raw.status)
      ? (raw.status as "CREATED" | "PENDING" | "PAID" | "FAILED")
      : undefined;
  const result = await listStaffPayments(getPrisma(), actor.id, page, pageSize, status);
  return (
    <div className="page-container">
      <p className="eyebrow">PAYMENT RECONCILIATION</p>
      <h1>Payments</h1>
      <p>
        Read-only attempts for {actor.globalZoneAccess ? "all zones" : "your assigned zones"}.
        Pending and exception records need follow-up before fulfilment.
      </p>
      <section className="overview-panel management-panel">
        <DataTable
          columns={[
            { key: "booking", label: "Booking" },
            { key: "customer", label: "Customer" },
            { key: "zone", label: "Zone", filter: "select" },
            { key: "provider", label: "Provider", filter: "select" },
            { key: "amount", label: "Amount" },
            { key: "status", label: "Status", filter: "select" },
            { key: "order", label: "Order / payment" },
            { key: "created", label: "Created" },
            { key: "verified", label: "Verified" },
          ] as DataTableColumn[]}
          rows={result.items.map((payment): DataTableRow => {
            const amountText = `${payment.currency} ${payment.amount}`;
            const orderText = `${payment.providerOrderId ?? "Pending order"} ${payment.providerPaymentId ?? ""}`.trim();
            const createdText = payment.createdAt.toLocaleString("en-IN");
            const verifiedText = payment.verifiedAt?.toLocaleString("en-IN") ?? "—";
            return {
              id: payment.id,
              cells: [
                <Link key="b" href={"/admin/payments/" + payment.id}>
                  {payment.bookingNumber}
                </Link>,
                payment.customer?.fullName ?? "—",
                payment.zone.name,
                payment.provider,
                amountText,
                <span key="s">
                  <StatusBadge status={payment.status} />
                  {payment.exception ? " — EXCEPTION" : ""}
                </span>,
                <span key="o">
                  {payment.providerOrderId ?? "Pending order"}
                  {payment.providerPaymentId && <small>{payment.providerPaymentId}</small>}
                </span>,
                createdText,
                verifiedText,
              ],
              filterValues: [
                payment.bookingNumber,
                payment.customer?.fullName ?? "",
                payment.zone.name,
                payment.provider,
                amountText,
                payment.status,
                orderText,
                createdText,
                verifiedText,
              ],
              sortValues: [
                payment.bookingNumber,
                payment.customer?.fullName ?? "",
                payment.zone.name,
                payment.provider,
                Number(payment.amount),
                payment.status,
                orderText,
                payment.createdAt.getTime(),
                payment.verifiedAt?.getTime() ?? 0,
              ],
            };
          })}
          searchPlaceholder="Filter payments by booking, customer, order ID, or status…"
          emptyMessage="No payment attempts are visible in your zones yet."
          serverPagination={{ pathname: "/admin/payments", ...result.pagination, params: raw }}
        />
      </section>
    </div>
  );
}
