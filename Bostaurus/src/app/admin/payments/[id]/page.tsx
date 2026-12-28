import { StatusBadge } from "@/components/ui/status-badge";
import Link from "next/link";
import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { getStaffPayment } from "@/server/modules/payment/service";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePageAccess("PAYMENT:VIEW");
  const { id } = await params;
  const payment = await getStaffPayment(getPrisma(), actor.id, id);
  return (
    <div className="page-container">
      <p className="eyebrow">PAYMENT ATTEMPT</p>
      <h1>{payment.bookingNumber}</h1>
      <p>
        <Link href="/admin/payments">Back to Payments</Link>
      </p>
      <dl>
        <dt>Customer</dt>
        <dd>
          {payment.customer?.fullName} ({payment.customer?.phone})
        </dd>
        <dt>Zone</dt>
        <dd>{payment.zone.name}</dd>
        <dt>Provider</dt>
        <dd>{payment.provider}</dd>
        <dt>Amount</dt>
        <dd>
          {payment.currency} {payment.amount}
        </dd>
        <dt>Status</dt>
        <dd>
          <StatusBadge status={payment.status} />
        </dd>
        <dt>Booking status</dt>
        <dd>
          <StatusBadge status={payment.bookingStatus} />
        </dd>
        <dt>Provider order</dt>
        <dd>{payment.providerOrderId ?? "Unresolved"}</dd>
        <dt>Provider payment</dt>
        <dd>{payment.providerPaymentId ?? "—"}</dd>
        <dt>Created</dt>
        <dd>{payment.createdAt.toLocaleString("en-IN")}</dd>
        <dt>Verified</dt>
        <dd>{payment.verifiedAt?.toLocaleString("en-IN") ?? "—"}</dd>
        <dt>Exception</dt>
        <dd>{payment.exception ? payment.failureCode : "None recorded"}</dd>
      </dl>
      <p>
        Reconciliation is read-only. Resolve provider discrepancies before any manual financial
        action.
      </p>
    </div>
  );
}
