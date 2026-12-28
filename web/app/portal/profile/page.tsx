"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PortalNav } from "@/components/portal-nav";
import { extractPortalError, portalRequest } from "@/lib/portal";

type ProfileData = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
};

type AddressData = {
  id: string;
  label: string | null;
  recipientName: string;
  phone: string | null;
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
  isDefault: boolean;
};

type NotificationItem = {
  id: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
};

export default function PortalProfilePage() {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [addresses, setAddresses] = useState<AddressData[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // New Address state
  const [label, setLabel] = useState("Farm");
  const [recipientName, setRecipientName] = useState("");
  const [phone, setPhone] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [postalCode, setPostalCode] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const meRes = await portalRequest<ProfileData>("/me/profile");
      if (!meRes.success || !meRes.data) {
        if (meRes.error?.code === "AUTHENTICATION_REQUIRED") {
          setUnauth(true);
          return;
        }
        setError(extractPortalError(meRes, "Could not load profile."));
        return;
      }
      setProfile(meRes.data);
      setFullName(meRes.data.fullName);
      setEmail(meRes.data.email ?? "");

      const [addrRes, notifRes] = await Promise.all([
        portalRequest<AddressData[]>("/me/addresses"),
        portalRequest<{ items: NotificationItem[] }>("/notifications?page=1&pageSize=10"),
      ]);
      if (addrRes.success && Array.isArray(addrRes.data)) setAddresses(addrRes.data);
      if (notifRes.success && notifRes.data?.items) setNotifications(notifRes.data.items);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 2 || cleanName.length > 120) {
      setError("Full name must be 2–120 characters.");
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await portalRequest<ProfileData>("/me/profile", {
        method: "PATCH",
        body: JSON.stringify({ fullName: cleanName, email: cleanEmail || null }),
      });
      if (!res.success || !res.data) {
        setError(extractPortalError(res, "Unable to update profile."));
        return;
      }
      setProfile(res.data);
      setMessage("Profile saved.");
    } finally {
      setBusy(false);
    }
  }

  async function addAddress(e: FormEvent) {
    e.preventDefault();
    const cleanPin = postalCode.trim();
    if (recipientName.trim().length < 2 || addressLine1.trim().length < 2 || !city.trim() || !stateName.trim()) {
      setError("Complete recipient name, street address, city, and state.");
      return;
    }
    if (!/^\d{6}$/.test(cleanPin)) {
      setError("Enter a valid 6-digit postal PIN code.");
      return;
    }
    if (phone.trim()) {
      const digits = phone.replace(/\D/g, "");
      if (digits.length < 7 || digits.length > 15) {
        setError("Enter a valid phone number (7–15 digits).");
        return;
      }
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await portalRequest("/me/addresses", {
        method: "POST",
        body: JSON.stringify({
          label: label.trim() || null,
          recipientName: recipientName.trim(),
          phone: phone.trim() || null,
          addressLine1: addressLine1.trim(),
          city: city.trim(),
          state: stateName.trim(),
          postalCode: cleanPin,
          country: "IN",
          isDefault: addresses.length === 0,
        }),
      });
      if (!res.success) {
        setError(extractPortalError(res, "Unable to add address."));
        return;
      }
      setRecipientName("");
      setPhone("");
      setAddressLine1("");
      setCity("");
      setStateName("");
      setPostalCode("");
      setMessage("Address added.");
      await loadAll();
    } finally {
      setBusy(false);
    }
  }

  async function setDefault(id: string) {
    await portalRequest(`/me/addresses/${encodeURIComponent(id)}/default`, { method: "POST" });
    await loadAll();
  }

  async function deleteAddr(id: string) {
    await portalRequest(`/me/addresses/${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadAll();
  }

  async function markNotificationsRead() {
    await portalRequest("/notifications/read-all", { method: "POST" });
    await loadAll();
  }

  return (
    <main className="content-section shell portal-shell">
      <div className="portal-card">
        <PortalNav />
        {loading ? (
          <p>Loading profile…</p>
        ) : unauth ? (
          <div className="portal-empty">
            <h3>Sign in to manage your profile &amp; addresses</h3>
            <Link className="primary-button" href="/portal/login?next=/portal/profile">
              Sign In to Customer Portal
            </Link>
          </div>
        ) : (
          <>
            <p className="portal-eyebrow">ACCOUNT SETTINGS</p>
            <h1>Profile, Saved Addresses &amp; Notifications</h1>
            {error && <p className="form-feedback error" role="alert">{error}</p>}
            {message && <p className="form-feedback success" role="status">{message}</p>}

            <div className="portal-grid">
              <div>
                <form onSubmit={saveProfile} className="portal-form" noValidate>
                  <h3>Edit Profile</h3>
                  <label>
                    Full Name
                    <input
                      value={fullName}
                      maxLength={120}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                    />
                  </label>
                  <label>
                    Email Address
                    <input
                      type="email"
                      maxLength={254}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </label>
                  {profile?.phone && (
                    <small>Verified phone: {profile.phone}</small>
                  )}
                  <button className="primary-button" type="submit" disabled={busy}>
                    Save Profile
                  </button>
                </form>

                <div className="portal-section-block">
                  <h3>Saved Pickup Addresses ({addresses.length})</h3>
                  {addresses.map((addr) => (
                    <article key={addr.id} className="portal-list-row">
                      <div>
                        <strong>
                          {addr.label || addr.recipientName}{" "}
                          {addr.isDefault && <span className="status-pill is-success">Default</span>}
                        </strong>
                        <small>
                          {addr.addressLine1}, {addr.city}, {addr.state} – {addr.postalCode}
                        </small>
                      </div>
                      <div className="inline-actions">
                        {!addr.isDefault && (
                          <button
                            type="button"
                            className="view-detail-btn"
                            onClick={() => void setDefault(addr.id)}
                          >
                            Set Default
                          </button>
                        )}
                        <button
                          type="button"
                          className="view-detail-btn"
                          onClick={() => void deleteAddr(addr.id)}
                        >
                          Remove
                        </button>
                      </div>
                    </article>
                  ))}

                  <form onSubmit={addAddress} className="portal-form" style={{ marginTop: 14 }} noValidate>
                    <h4>Add New Pickup Address</h4>
                    <input placeholder="Label (e.g. Farm / Mill)" maxLength={40} value={label} onChange={(e) => setLabel(e.target.value)} />
                    <input placeholder="Recipient Name" maxLength={120} value={recipientName} onChange={(e) => setRecipientName(e.target.value)} required />
                    <input placeholder="Phone (optional)" maxLength={24} value={phone} onChange={(e) => setPhone(e.target.value)} />
                    <input placeholder="Street / Village Address" maxLength={200} value={addressLine1} onChange={(e) => setAddressLine1(e.target.value)} required />
                    <div className="inline-actions">
                      <input placeholder="City" maxLength={80} value={city} onChange={(e) => setCity(e.target.value)} required />
                      <input placeholder="State" maxLength={80} value={stateName} onChange={(e) => setStateName(e.target.value)} required />
                      <input
                        placeholder="6-Digit PIN"
                        inputMode="numeric"
                        maxLength={6}
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        required
                      />
                    </div>
                    <button type="submit" className="outline-button" disabled={busy}>
                      Add Address
                    </button>
                  </form>
                </div>
              </div>

              <aside className="portal-summary">
                <div className="section-heading-line">
                  <h3>Notifications</h3>
                  {notifications.some((n) => !n.readAt) && (
                    <button type="button" className="view-detail-btn" onClick={() => void markNotificationsRead()}>
                      Mark all read
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <p>No notifications yet.</p>
                ) : (
                  notifications.map((n) => (
                    <div key={n.id} style={{ padding: "8px 0", borderBottom: "1px solid var(--line, #e2e8f0)" }}>
                      <strong>{n.title}</strong>
                      <p style={{ margin: "2px 0", fontSize: 13 }}>{n.body}</p>
                      <small>{new Date(n.createdAt).toLocaleString("en-IN")}</small>
                    </div>
                  ))
                )}
              </aside>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
