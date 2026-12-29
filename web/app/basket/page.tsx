"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  clearBasket,
  extractPortalError,
  portalRequest,
  readBasket,
  removeBasketItem,
  subscribeBasket,
  type BasketEntry,
} from "@/lib/portal";

type SavedAddress = {
  id: string;
  label: string | null;
  addressType?: string | null;
  recipientName: string;
  phone?: string | null;
  addressLine1: string;
  addressLine2?: string | null;
  landmark?: string | null;
  city: string;
  district?: string | null;
  state: string;
  postalCode: string;
  pickupInstructions?: string | null;
  isDefault: boolean;
};

function randomIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replaceAll("-", "");
  }
  return `${Date.now()}webbasket${Math.random().toString(36).slice(2, 12)}`;
}

export default function BasketPage() {
  const router = useRouter();
  const [items, setItems] = useState<BasketEntry[]>([]);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setItems(readBasket());
    const unsub = subscribeBasket(setItems);
    void (async () => {
      const me = await portalRequest<{ id: string }>("/me/profile");
      if (!me.success) {
        setLoggedIn(false);
        return;
      }
      setLoggedIn(true);
      const addrRes = await portalRequest<SavedAddress[]>("/me/addresses");
      if (addrRes.success && Array.isArray(addrRes.data)) {
        setAddresses(addrRes.data);
        const def = addrRes.data.find((a) => a.isDefault) ?? addrRes.data[0];
        if (def) setSelectedAddressId(def.id);
      }
    })();
    return unsub;
  }, []);

  const totalEstimate = items.reduce(
    (sum, item) => sum + (item.amount ? Number.parseFloat(item.amount) || 0 : 0),
    0,
  );
  const currency = items.find((i) => i.currency)?.currency ?? "INR";

  async function checkout() {
    if (busy || !items.length) return;
    if (!selectedAddressId) {
      setError("Please select a saved sample pickup address first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const testIds = items.filter((i) => i.kind === "test").map((i) => i.id);
      const packageIds = items.filter((i) => i.kind === "package").map((i) => i.id);
      const res = await portalRequest<{ id: string }>("/bookings", {
        method: "POST",
        headers: { "idempotency-key": randomIdempotencyKey() },
        body: JSON.stringify({ addressId: selectedAddressId, testIds, packageIds }),
      });
      if (!res.success || !res.data?.id) {
        setError(extractPortalError(res, "Unable to create booking."));
        return;
      }
      clearBasket();
      router.push(`/portal/bookings/${encodeURIComponent(res.data.id)}`);
    } catch {
      setError("Network error while creating booking.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="content-section shell portal-shell">
      <div className="portal-card">
        <div className="section-heading-line" style={{ marginBottom: 16 }}>
          <div>
            <p className="portal-eyebrow">BOOKING BASKET</p>
            <h1>Your Test Basket ({items.length})</h1>
          </div>
          <Link className="outline-button" href="/services">
            Browse Tests
          </Link>
        </div>

        {items.length === 0 ? (
          <div className="portal-empty">
            <h3>Your booking basket is empty</h3>
            <p>Add individual lab tests or multi-parameter packages to schedule sample testing.</p>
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
          <div className="portal-grid">
            <div>
              {items.map((item) => (
                <article key={`${item.kind}:${item.id}`} className="portal-list-row">
                  <div>
                    <small>{item.kind === "package" ? "PACKAGE" : "TEST"} · {item.code}</small>
                    <strong>{item.name}</strong>
                    <small>{item.categoryOrSummary}</small>
                  </div>
                  <div className="inline-actions">
                    <strong>
                      {item.amount ? `${item.currency} ${item.amount}` : "Price on enquiry"}
                    </strong>
                    <button
                      type="button"
                      className="view-detail-btn"
                      onClick={() => setItems(removeBasketItem(item.kind, item.id))}
                    >
                      Remove
                    </button>
                  </div>
                </article>
              ))}
            </div>

            <aside className="portal-summary">
              <h3>Booking Summary</h3>
              <p>
                Estimated total: <strong>{currency} {totalEstimate.toFixed(2)}</strong>
              </p>

              {loggedIn === false ? (
                <div className="portal-note">
                  <p>Sign in with your customer account to select your address and confirm this booking.</p>
                  <Link className="primary-button" href="/portal/login?next=/basket">
                    Sign In to Continue
                  </Link>
                </div>
              ) : loggedIn === true ? (
                <>
                  <label style={{ display: "grid", gap: 6, marginTop: 8 }}>
                    Sample Pickup / Booking Address
                    {addresses.length > 0 ? (
                      <>
                        <select
                          value={selectedAddressId}
                          onChange={(e) => setSelectedAddressId(e.target.value)}
                        >
                          {addresses.map((addr) => (
                            <option key={addr.id} value={addr.id}>
                              {(addr.label || addr.recipientName)} — {addr.city} ({addr.postalCode})
                            </option>
                          ))}
                        </select>
                        {(() => {
                          const activeAddr = addresses.find((a) => a.id === selectedAddressId);
                          if (!activeAddr) return null;
                          return (
                            <div
                              style={{
                                marginTop: 6,
                                padding: 10,
                                borderRadius: 10,
                                background: "#ffffff",
                                border: "1px solid #e2e8f0",
                                fontSize: 12.5,
                                color: "#334155",
                                fontWeight: 500,
                              }}
                            >
                              <strong>{activeAddr.recipientName}</strong>
                              {activeAddr.phone ? ` · ${activeAddr.phone}` : ""}
                              <div>
                                {activeAddr.addressLine1}
                                {activeAddr.addressLine2 ? `, ${activeAddr.addressLine2}` : ""}
                                {activeAddr.landmark ? `, Near ${activeAddr.landmark}` : ""}
                              </div>
                              <div>
                                {[activeAddr.city, activeAddr.district, activeAddr.state]
                                  .filter(Boolean)
                                  .join(", ")}{" "}
                                – {activeAddr.postalCode}
                              </div>
                              {activeAddr.pickupInstructions && (
                                <div style={{ color: "#1565C0", marginTop: 3 }}>
                                  Note: {activeAddr.pickupInstructions}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                        <Link href="/portal/profile" style={{ fontSize: 12.5, color: "#1565C0", fontWeight: 700 }}>
                          + Manage or Add Saved Addresses
                        </Link>
                      </>
                    ) : (
                      <Link className="outline-button" href="/portal/profile">
                        Add Pickup Address First →
                      </Link>
                    )}
                  </label>
                  {error && (
                    <p className="form-feedback error" role="alert">
                      {error}
                    </p>
                  )}
                  <div style={{ marginTop: 8 }}>
                    <button
                      type="button"
                      className="primary-button"
                      disabled={busy || !selectedAddressId}
                      onClick={() => void checkout()}
                    >
                      {busy ? "Creating Booking…" : "Confirm Booking & Proceed"}
                    </button>
                  </div>
                </>
              ) : (
                <p>Checking customer session…</p>
              )}
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
