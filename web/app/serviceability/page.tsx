"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { extractPortalError, portalRequest } from "@/lib/portal";

type ServiceabilityResult = {
  serviceable: boolean;
  zone?: { code: string; name: string };
  logistics?: {
    customerArrangedCourier: boolean;
    bostaurusPickup: boolean;
  };
};

export default function ServiceabilityPage() {
  const [postalCode, setPostalCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ServiceabilityResult | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = postalCode.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setError("Enter a valid 6-digit postal PIN code (e.g. 226001).");
      setResult(null);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const json = await portalRequest<ServiceabilityResult>(
        `/serviceability?postalCode=${encodeURIComponent(cleaned)}`,
      );
      if (!json.success || !json.data) {
        setError(extractPortalError(json, "Could not verify PIN code right now."));
        setResult(null);
        return;
      }
      setResult(json.data);
    } catch {
      setError("Network error while checking serviceability.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="content-section shell portal-shell">
      <div className="portal-card" style={{ maxWidth: 640, margin: "0 auto" }}>
        <p className="portal-eyebrow">REGIONAL COVERAGE</p>
        <h1>Check Sample Pickup Serviceability</h1>
        <p>
          Enter your 6-digit postal PIN code to see whether doorstep Bostaurus pickup or
          customer-arranged courier submission is active for your area.
        </p>

        <form onSubmit={onSubmit} className="portal-form" noValidate>
          <label>
            6-Digit Postal PIN Code
            <input
              name="postalCode"
              inputMode="numeric"
              minLength={6}
              maxLength={6}
              value={postalCode}
              onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              aria-invalid={Boolean(error)}
              placeholder="e.g. 226001"
              required
            />
          </label>
          {error && (
            <p className="form-feedback error" role="alert">
              {error}
            </p>
          )}
          <button className="primary-button" type="submit" disabled={busy}>
            {busy ? "Checking…" : "Check Availability"}
          </button>
        </form>

        {result && (
          <div className="portal-result-box" aria-live="polite">
            {result.serviceable ? (
              <>
                <span className="status-pill is-success">Service Available</span>
                <h3>Zone: {result.zone?.name ?? result.zone?.code}</h3>
                <ul>
                  <li>
                    Customer-arranged courier:{" "}
                    <strong>
                      {result.logistics?.customerArrangedCourier ? "Available" : "Unavailable"}
                    </strong>
                  </li>
                  <li>
                    Bostaurus doorstep pickup:{" "}
                    <strong>
                      {result.logistics?.bostaurusPickup ? "Available" : "Unavailable"}
                    </strong>
                  </li>
                </ul>
                <div className="inline-actions" style={{ marginTop: 14 }}>
                  <Link className="primary-button" href="/services">
                    Book a Test
                  </Link>
                  <Link className="outline-button" href="/portal/profile">
                    Manage Saved Addresses
                  </Link>
                </div>
              </>
            ) : (
              <>
                <span className="status-pill is-warn">Not Yet Serviceable</span>
                <h3>PIN {postalCode} is outside our current active service zones</h3>
                <p>
                  You can still contact our lab coordination team to request bulk farm collection
                  coverage.
                </p>
                <Link
                  className="outline-button"
                  href={`/contact?subject=${encodeURIComponent(`Serviceability enquiry for PIN ${postalCode}`)}`}
                >
                  Contact Coordination Team
                </Link>
              </>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
