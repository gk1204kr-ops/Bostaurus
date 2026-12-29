"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PortalNav } from "@/components/portal-nav";
import { extractPortalError, portalRequest } from "@/lib/portal";

type BookingSummary = {
  id: string;
  bookingNumber: string;
  status: string;
  paymentStatus?: string;
  reportStatus: string | null;
  total: string;
  currency: string;
  createdAt: string;
  zone: { name: string };
  items: Array<{
    id: string;
    testName?: string;
    testNameSnapshot?: string;
  }>;
};

export default function PortalBookingsPage() {
  const [bookings, setBookings] = useState<BookingSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void (async () => {
      setLoading(true);
      try {
        const res = await portalRequest<{ items: BookingSummary[] }>("/bookings?page=1&pageSize=30");
        if (!res.success) {
          if (res.error?.code === "AUTHENTICATION_REQUIRED") {
            setUnauth(true);
            return;
          }
          setError(extractPortalError(res, "Unable to load bookings."));
          return;
        }
        setBookings(res.data?.items ?? []);
      } catch {
        setError("Network error while loading bookings.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <main className="content-section shell portal-shell">
      <div className="portal-card">
        <PortalNav />
        <div className="portal-heading-bar">
          <div>
            <p className="portal-eyebrow">CUSTOMER ORDERS</p>
            <h1>My Bookings</h1>
          </div>
          <Link className="primary-button" href="/services">
            + Book New Test
          </Link>
        </div>

        {loading ? (
          <p>Loading your bookings…</p>
        ) : unauth ? (
          <div className="portal-empty">
            <h3>Sign in to view your bookings</h3>
            <p>Access your sample pickup requests, live laboratory progress, and digital reports.</p>
            <Link className="primary-button" href="/portal/login?next=/portal/bookings">
              Sign In to Customer Portal
            </Link>
          </div>
        ) : error ? (
          <p className="form-feedback error" role="alert">{error}</p>
        ) : bookings.length === 0 ? (
          <div className="portal-empty">
            <h3>No bookings yet</h3>
            <p>Browse our agricultural lab tests and packages to schedule your first sample test.</p>
            <div className="inline-actions">
              <Link className="primary-button" href="/services">
                Browse Tests
              </Link>
              <Link className="outline-button" href="/packages">
                Browse Packages
              </Link>
            </div>
          </div>
        ) : (
          <div className="portal-table-wrap">
            {bookings.map((b) => {
              const payBadge = (b.paymentStatus || (b.status === "AWAITING_PAYMENT" ? "AWAITING PAYMENT" : b.status)).replaceAll("_", " ");
              return (
                <article key={b.id} className="portal-list-row">
                  <div>
                    <div className="inline-actions" style={{ marginBottom: 4 }}>
                      <strong>{b.bookingNumber}</strong>
                      <span className="status-pill">{b.status.replaceAll("_", " ")}</span>
                      <span className={`status-pill ${payBadge === "PAID" ? "is-success" : "is-subtle"}`}>
                        {payBadge}
                      </span>
                    </div>
                    <small>
                      {b.items
                        .map((i) => i.testName || i.testNameSnapshot || "Laboratory Test")
                        .join(" · ")}
                    </small>
                    <small>
                      Zone: {b.zone.name} · {new Date(b.createdAt).toLocaleDateString("en-IN")}
                    </small>
                  </div>
                  <div className="inline-actions">
                    <strong>
                      {b.currency} {b.total}
                    </strong>
                    <Link className="outline-button" href={`/portal/bookings/${encodeURIComponent(b.id)}`}>
                      View Details
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
