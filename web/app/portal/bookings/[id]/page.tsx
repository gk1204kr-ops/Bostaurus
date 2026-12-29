"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PortalNav } from "@/components/portal-nav";
import { extractPortalError, portalRequest } from "@/lib/portal";

type BookingDetail = {
  id: string;
  bookingNumber: string;
  status: string;
  paymentStatus?: string;
  subtotal?: string;
  discountAmount?: string;
  total: string;
  currency: string;
  createdAt: string;
  cancellable?: boolean;
  zone: { name: string };
  address: {
    label?: string | null;
    recipientName: string;
    phone?: string | null;
    addressLine1: string;
    addressLine2?: string | null;
    landmark?: string | null;
    city: string;
    state: string;
    postalCode: string;
  };
  items: Array<{
    id: string;
    testCode?: string;
    testName?: string;
    testNameSnapshot?: string;
    sourcePackageName?: string | null;
    unitPrice?: string;
    priceAmountSnapshot?: string;
    currency?: string;
  }>;
  reports?: Array<{ id: string; reportNumber: string; status?: string; version?: number }>;
};

type LogisticsData = {
  available: boolean;
  customerArrangedCourierAvailable: boolean;
  bostaurusPickupAvailable: boolean;
  shipment: {
    id: string;
    flow: string;
    status: string;
    courierProvider: string | null;
    trackingNumber: string | null;
    pickupReference: string | null;
  } | null;
  samples: Array<{
    id: string;
    sampleIdentifier: string;
    sampleTypeName: string;
    status: string;
    accessionNumber: string | null;
  }>;
};

type PaymentOrderResponse = {
  payment: { id: string; status: string };
  checkout: { key: string; orderId: string; amountMinor: number; currency: string } | null;
};

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if ("Razorpay" in window) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function PortalBookingDetailPage() {
  const params = useParams<{ id: string }>();
  const bookingId = params.id;
  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [logistics, setLogistics] = useState<LogisticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [courierProvider, setCourierProvider] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [remarks, setRemarks] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, lRes] = await Promise.all([
        portalRequest<BookingDetail>(`/bookings/${encodeURIComponent(bookingId)}`),
        portalRequest<LogisticsData>(`/bookings/${encodeURIComponent(bookingId)}/logistics`),
      ]);
      if (bRes.success && bRes.data) setBooking(bRes.data);
      else setError(extractPortalError(bRes, "Unable to load booking."));
      if (lRes.success && lRes.data) setLogistics(lRes.data);
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function startPayment() {
    if (busy || !booking) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID().replaceAll("-", "")
          : `${Date.now()}payweb`;
      const orderRes = await portalRequest<PaymentOrderResponse>(
        `/bookings/${encodeURIComponent(booking.id)}/payments`,
        {
          method: "POST",
          headers: { "idempotency-key": idempotencyKey },
          body: JSON.stringify({}),
        },
      );
      if (!orderRes.success || !orderRes.data) {
        setError(extractPortalError(orderRes, "Could not start payment."));
        return;
      }
      const checkout = orderRes.data.checkout;
      if (!checkout) {
        setMessage("Payment order created. Refreshing booking status…");
        await refresh();
        return;
      }
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        setError("Could not load Razorpay checkout script.");
        return;
      }
      const RazorpayCtor = (window as unknown as {
        Razorpay: new (opts: Record<string, unknown>) => { open: () => void };
      }).Razorpay;
      const rzp = new RazorpayCtor({
        key: checkout.key,
        amount: checkout.amountMinor,
        currency: checkout.currency,
        name: "Bostaurus Lab",
        description: `Booking ${booking.bookingNumber}`,
        order_id: checkout.orderId,
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await portalRequest(
            `/payments/${encodeURIComponent(orderRes.data!.payment.id)}/verify`,
            {
              method: "POST",
              body: JSON.stringify({
                providerOrderId: response.razorpay_order_id,
                providerPaymentId: response.razorpay_payment_id,
                providerSignature: response.razorpay_signature,
              }),
            },
          );
          if (!verifyRes.success) {
            setError(extractPortalError(verifyRes, "Payment verification failed."));
          } else {
            setMessage("Payment verified! Choose sample pickup or courier below.");
            await refresh();
          }
        },
      });
      rzp.open();
    } finally {
      setBusy(false);
    }
  }

  async function requestPickup() {
    if (busy || !booking) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await portalRequest(
        `/bookings/${encodeURIComponent(booking.id)}/logistics/pickup`,
        {
          method: "POST",
          body: JSON.stringify({ remarks: remarks.trim() || null }),
        },
      );
      if (!res.success) {
        setError(extractPortalError(res, "Could not request Bostaurus pickup."));
        return;
      }
      setMessage("Pickup request submitted cleanly.");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function submitCourier(e: FormEvent) {
    e.preventDefault();
    if (busy || !booking) return;
    const provider = courierProvider.trim();
    const awb = trackingNumber.trim();
    if (provider.length < 2 || provider.length > 120) {
      setError("Enter a courier provider name (2–120 characters).");
      return;
    }
    if (!/^[A-Za-z0-9][A-Za-z0-9._/-]{4,79}$/.test(awb)) {
      setError("Enter a valid tracking / AWB number (5–80 characters).");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await portalRequest(
        `/bookings/${encodeURIComponent(booking.id)}/logistics/own-courier`,
        {
          method: "POST",
          body: JSON.stringify({
            courierProvider: provider,
            trackingNumber: awb,
            dispatchedAt: new Date().toISOString(),
            remarks: remarks.trim() || null,
          }),
        },
      );
      if (!res.success) {
        setError(extractPortalError(res, "Could not submit courier tracking details."));
        return;
      }
      setMessage("Courier details saved.");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function cancelBooking() {
    if (busy || !booking) return;
    setBusy(true);
    setError("");
    try {
      const res = await portalRequest(`/bookings/${encodeURIComponent(booking.id)}/cancel`, {
        method: "POST",
      });
      if (!res.success) {
        setError(extractPortalError(res, "Could not cancel booking."));
        return;
      }
      setMessage("Booking cancelled.");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="content-section shell portal-shell">
      <div className="portal-card">
        <PortalNav />
        <Link href="/portal/bookings">← Back to My Bookings</Link>

        {loading ? (
          <p style={{ marginTop: 16 }}>Loading booking details…</p>
        ) : !booking ? (
          <p className="form-feedback error" style={{ marginTop: 16 }}>
            {error || "Booking not found."}
          </p>
        ) : (
          <>
            <div className="portal-heading-bar" style={{ marginTop: 12 }}>
              <div>
                <p className="portal-eyebrow">BOOKING DETAIL</p>
                <h1>{booking.bookingNumber}</h1>
                <small>
                  Zone: {booking.zone.name} · Created {new Date(booking.createdAt).toLocaleString("en-IN")}
                </small>
              </div>
              <div className="inline-actions">
                <span className="status-pill">{booking.status.replaceAll("_", " ")}</span>
                <span
                  className={`status-pill ${
                    booking.paymentStatus === "PAID" ? "is-success" : "is-subtle"
                  }`}
                >
                  {(booking.paymentStatus || booking.status).replaceAll("_", " ")}
                </span>
              </div>
            </div>

            {error && <p className="form-feedback error" role="alert">{error}</p>}
            {message && <p className="form-feedback success" role="status">{message}</p>}

            <div className="portal-grid">
              <div>
                <h3>Booked Tests ({booking.items.length})</h3>
                {booking.items.map((item) => {
                  const title = item.testName || item.testNameSnapshot || "Laboratory Test";
                  const price = item.unitPrice || item.priceAmountSnapshot || "0.00";
                  return (
                    <article key={item.id} className="portal-list-row">
                      <div>
                        <strong>{title}</strong>
                        <small>
                          {[item.testCode, item.sourcePackageName ? `Package: ${item.sourcePackageName}` : null]
                            .filter(Boolean)
                            .join(" · ") || "Standard Assay"}
                        </small>
                      </div>
                      <strong>
                        {item.currency || booking.currency} {price}
                      </strong>
                    </article>
                  );
                })}

                <div className="portal-section-block">
                  <h3>Sample Logistics &amp; Pickup</h3>
                  {!logistics?.available ? (
                    <p>Complete payment confirmation to unlock Bostaurus pickup or courier dispatch.</p>
                  ) : logistics.shipment ? (
                    <div className="portal-result-box">
                      <p>
                        <strong>Flow:</strong> {logistics.shipment.flow.replaceAll("_", " ")} ·{" "}
                        <span className="status-pill">{logistics.shipment.status.replaceAll("_", " ")}</span>
                      </p>
                      {logistics.shipment.courierProvider && (
                        <p>
                          <strong>Courier:</strong> {logistics.shipment.courierProvider}
                        </p>
                      )}
                      {logistics.shipment.trackingNumber && (
                        <p>
                          <strong>Tracking / AWB:</strong> {logistics.shipment.trackingNumber}
                        </p>
                      )}
                      {logistics.shipment.pickupReference && (
                        <p>
                          <strong>Pickup Reference:</strong> {logistics.shipment.pickupReference}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="portal-result-box">
                      <p>Choose how you want to send your sample to Bostaurus Lab:</p>
                      <label style={{ display: "grid", gap: 6, margin: "10px 0" }}>
                        Remarks (optional)
                        <input
                          maxLength={500}
                          value={remarks}
                          onChange={(e) => setRemarks(e.target.value)}
                          placeholder="Gate instructions or packaging note"
                        />
                      </label>
                      <div className="inline-actions" style={{ marginBottom: 14 }}>
                        {logistics.bostaurusPickupAvailable && (
                          <button
                            type="button"
                            className="primary-button"
                            disabled={busy}
                            onClick={() => void requestPickup()}
                          >
                            Request Bostaurus Pickup
                          </button>
                        )}
                      </div>
                      {logistics.customerArrangedCourierAvailable && (
                        <form onSubmit={submitCourier} className="portal-form">
                          <strong>Or submit self-arranged courier tracking:</strong>
                          <input
                            placeholder="Courier Provider (e.g. BlueDart)"
                            maxLength={120}
                            value={courierProvider}
                            onChange={(e) => setCourierProvider(e.target.value)}
                            required
                          />
                          <input
                            placeholder="Tracking / AWB Number"
                            maxLength={80}
                            value={trackingNumber}
                            onChange={(e) => setTrackingNumber(e.target.value)}
                            required
                          />
                          <button type="submit" className="outline-button" disabled={busy}>
                            Submit Courier Details
                          </button>
                        </form>
                      )}
                    </div>
                  )}

                  {logistics && logistics.samples.length > 0 && (
                    <div style={{ marginTop: 14 }}>
                      <h4>Samples ({logistics.samples.length})</h4>
                      {logistics.samples.map((s) => (
                        <article key={s.id} className="portal-list-row">
                          <div>
                            <strong>{s.sampleTypeName}</strong>
                            <small>
                              {s.sampleIdentifier}
                              {s.accessionNumber ? ` · Accession ${s.accessionNumber}` : ""}
                            </small>
                          </div>
                          <span className="status-pill">{s.status.replaceAll("_", " ")}</span>
                        </article>
                      ))}
                    </div>
                  )}
                </div>

                {booking.reports && booking.reports.length > 0 && (
                  <div className="portal-section-block">
                    <h3>Published Reports</h3>
                    {booking.reports.map((r) => (
                      <article key={r.id} className="portal-list-row">
                        <div>
                          <strong>{r.reportNumber}</strong>
                          <small>{r.status}</small>
                        </div>
                        <div className="inline-actions">
                          <a
                            className="outline-button"
                            href={`/api/portal/reports/${encodeURIComponent(r.id)}/download?preview=1`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Open PDF
                          </a>
                          <a
                            className="primary-button"
                            href={`/api/portal/reports/${encodeURIComponent(r.id)}/download?download=1`}
                            download={`${r.reportNumber}.pdf`}
                          >
                            Download PDF
                          </a>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>

              <aside className="portal-summary">
                <h3>Summary &amp; Actions</h3>
                <div style={{ display: "grid", gap: 6 }}>
                  {booking.subtotal && booking.discountAmount && booking.discountAmount !== "0.00" && (
                    <>
                      <p>
                        <strong>Subtotal:</strong> {booking.currency} {booking.subtotal}
                      </p>
                      <p style={{ color: "#15803d" }}>
                        <strong>Package Savings:</strong> -{booking.currency} {booking.discountAmount}
                      </p>
                    </>
                  )}
                  <p style={{ fontSize: 16, color: "var(--navy)" }}>
                    <strong>Total Payable:</strong> {booking.currency} {booking.total}
                  </p>
                  <p>
                    <strong>Payment Status:</strong>{" "}
                    <span
                      className={`status-pill ${
                        booking.paymentStatus === "PAID" ? "is-success" : "is-warn"
                      }`}
                    >
                      {(booking.paymentStatus || booking.status).replaceAll("_", " ")}
                    </span>
                  </p>
                </div>

                <div style={{ paddingTop: 10, borderTop: "1px solid #e2e8f0" }}>
                  <p style={{ fontWeight: 700, marginBottom: 4, color: "var(--navy)" }}>
                    Sample Pickup Address {booking.address.label ? `(${booking.address.label})` : ""}
                  </p>
                  <p>
                    {booking.address.recipientName}
                    {booking.address.phone ? ` · ${booking.address.phone}` : ""}
                  </p>
                  <p>
                    {booking.address.addressLine1}
                    {booking.address.addressLine2 ? `, ${booking.address.addressLine2}` : ""}
                    {booking.address.landmark ? `, Near ${booking.address.landmark}` : ""}
                  </p>
                  <p>
                    {booking.address.city}, {booking.address.state} – {booking.address.postalCode}
                  </p>
                </div>

                <div className="inline-actions" style={{ marginTop: 8 }}>
                  {booking.status === "AWAITING_PAYMENT" && booking.paymentStatus !== "PAID" && (
                    <button
                      type="button"
                      className="primary-button"
                      disabled={busy}
                      onClick={() => void startPayment()}
                    >
                      {busy ? "Processing…" : "Pay Now"}
                    </button>
                  )}
                  {(booking.cancellable || booking.status === "AWAITING_PAYMENT") && (
                    <button
                      type="button"
                      className="btn-danger-outline"
                      disabled={busy}
                      onClick={() => void cancelBooking()}
                    >
                      Cancel Booking
                    </button>
                  )}
                </div>
              </aside>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
