"use client";

import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PortalNav } from "@/components/portal-nav";
import { extractPortalError, portalRequest } from "@/lib/portal";

type ProfileData = {
  id: string;
  fullName: string;
  email: string | null;
  isEmailVerified?: boolean;
  phone: string | null;
  alternatePhone?: string | null;
  companyName?: string | null;
  customerType?: string | null;
};

type AddressData = {
  id: string;
  label: string | null;
  addressType?: string | null;
  recipientName: string;
  phone: string | null;
  addressLine1: string;
  addressLine2?: string | null;
  landmark?: string | null;
  city: string;
  district?: string | null;
  state: string;
  country?: string;
  postalCode: string;
  pickupInstructions?: string | null;
  isDefault: boolean;
};

type NotificationItem = {
  id: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
};

const CUSTOMER_TYPES = [
  ["INDIVIDUAL", "Individual Farmer / Owner"],
  ["FARM", "Commercial Farm"],
  ["DAIRY", "Dairy Farm / Cooperative"],
  ["FEED_MILL", "Animal Feed Mill / Manufacturer"],
  ["AGRIBUSINESS", "Agribusiness / Distributor"],
  ["COOPERATIVE", "Agricultural Cooperative"],
  ["INSTITUTION", "Research / Testing Institution"],
] as const;

const ADDRESS_TYPES = [
  ["FARM", "Farm"],
  ["HOME", "Home"],
  ["OFFICE", "Office"],
  ["LAB_PICKUP", "Laboratory Pickup Point"],
  ["OTHER", "Custom Location"],
] as const;

export default function PortalProfilePage() {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [alternatePhone, setAlternatePhone] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [customerType, setCustomerType] = useState("");
  const [editingProfile, setEditingProfile] = useState(false);

  const [addresses, setAddresses] = useState<AddressData[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Address Form State (Add or Edit)
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [addressType, setAddressType] = useState("FARM");
  const [label, setLabel] = useState("Farm");
  const [recipientName, setRecipientName] = useState("");
  const [addrPhone, setAddrPhone] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [addressLine2, setAddressLine2] = useState("");
  const [landmark, setLandmark] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [stateName, setStateName] = useState("");
  const [country, setCountry] = useState("IN");
  const [postalCode, setPostalCode] = useState("");
  const [pickupInstructions, setPickupInstructions] = useState("");
  const [makeDefault, setMakeDefault] = useState(false);

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  const syncProfileForm = useCallback((p: ProfileData) => {
    setFullName(p.fullName);
    setEmail(p.email ?? "");
    setPhoneNumber(p.phone ?? "");
    setAlternatePhone(p.alternatePhone ?? "");
    setCompanyName(p.companyName ?? "");
    setCustomerType(p.customerType ?? "");
  }, []);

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
      syncProfileForm(meRes.data);

      const [addrRes, notifRes] = await Promise.all([
        portalRequest<AddressData[]>("/me/addresses"),
        portalRequest<{ items: NotificationItem[] }>("/notifications?page=1&pageSize=10"),
      ]);
      if (addrRes.success && Array.isArray(addrRes.data)) setAddresses(addrRes.data);
      if (notifRes.success && notifRes.data?.items) setNotifications(notifRes.data.items);
    } finally {
      setLoading(false);
    }
  }, [syncProfileForm]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  function resetAddressForm() {
    setEditingAddressId(null);
    setAddressType("FARM");
    setLabel("Farm");
    setRecipientName(profile?.fullName || "");
    setAddrPhone(profile?.phone || "");
    setAddressLine1("");
    setAddressLine2("");
    setLandmark("");
    setCity("");
    setDistrict("");
    setStateName("");
    setCountry("IN");
    setPostalCode("");
    setPickupInstructions("");
    setMakeDefault(addresses.length === 0);
  }

  function startEditAddress(addr: AddressData) {
    setEditingAddressId(addr.id);
    setAddressType(addr.addressType || "FARM");
    setLabel(addr.label || "");
    setRecipientName(addr.recipientName);
    setAddrPhone(addr.phone || "");
    setAddressLine1(addr.addressLine1);
    setAddressLine2(addr.addressLine2 || "");
    setLandmark(addr.landmark || "");
    setCity(addr.city);
    setDistrict(addr.district || "");
    setStateName(addr.state);
    setCountry(addr.country || "IN");
    setPostalCode(addr.postalCode);
    setPickupInstructions(addr.pickupInstructions || "");
    setMakeDefault(addr.isDefault);
    setError("");
    setMessage("");
  }

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phoneNumber.trim();
    const cleanAlt = alternatePhone.trim();

    if (cleanName.length < 2 || cleanName.length > 160) {
      setError("Full name must be 2–160 characters.");
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (cleanPhone && (cleanPhone.replace(/\D/g, "").length < 7 || cleanPhone.replace(/\D/g, "").length > 15)) {
      setError("Enter a valid primary mobile number (7–15 digits).");
      return;
    }
    if (cleanAlt && (cleanAlt.replace(/\D/g, "").length < 7 || cleanAlt.replace(/\D/g, "").length > 15)) {
      setError("Enter a valid alternate mobile number (7–15 digits).");
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");
    try {
      const payload: Record<string, unknown> = {
        fullName: cleanName,
        phone: cleanPhone || null,
        alternatePhone: cleanAlt || null,
        companyName: companyName.trim() || null,
        customerType: customerType || null,
      };
      if (!profile?.isEmailVerified) {
        payload.email = cleanEmail || null;
      }
      const res = await portalRequest<ProfileData>("/me/profile", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      if (!res.success || !res.data) {
        setError(extractPortalError(res, "Unable to update profile."));
        return;
      }
      setProfile(res.data);
      syncProfileForm(res.data);
      setEditingProfile(false);
      setMessage("Customer profile updated successfully.");
    } finally {
      setBusy(false);
    }
  }

  async function saveAddressForm(e: FormEvent) {
    e.preventDefault();
    const cleanPin = postalCode.trim();
    if (
      recipientName.trim().length < 2 ||
      addressLine1.trim().length < 2 ||
      !city.trim() ||
      !stateName.trim()
    ) {
      setError("Complete contact person name, address line 1, city, and state.");
      return;
    }
    if (!/^\d{6}$/.test(cleanPin)) {
      setError("Enter a valid 6-digit postal PIN code.");
      return;
    }
    if (addrPhone.trim()) {
      const digits = addrPhone.replace(/\D/g, "");
      if (digits.length < 7 || digits.length > 15) {
        setError("Enter a valid contact mobile number (7–15 digits).");
        return;
      }
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const path = editingAddressId
        ? `/me/addresses/${encodeURIComponent(editingAddressId)}`
        : "/me/addresses";
      const res = await portalRequest(path, {
        method: editingAddressId ? "PATCH" : "POST",
        body: JSON.stringify({
          label: label.trim() || null,
          addressType: addressType || null,
          recipientName: recipientName.trim(),
          phone: addrPhone.trim() || null,
          addressLine1: addressLine1.trim(),
          addressLine2: addressLine2.trim() || null,
          landmark: landmark.trim() || null,
          city: city.trim(),
          district: district.trim() || null,
          state: stateName.trim(),
          country: country.trim().toUpperCase().slice(0, 2) || "IN",
          postalCode: cleanPin,
          pickupInstructions: pickupInstructions.trim() || null,
          isDefault: makeDefault || addresses.length === 0,
        }),
      });
      if (!res.success) {
        setError(extractPortalError(res, "Unable to save address."));
        return;
      }
      resetAddressForm();
      setMessage(editingAddressId ? "Saved pickup address updated." : "New pickup address added.");
      await loadAll();
    } finally {
      setBusy(false);
    }
  }

  async function setDefault(id: string) {
    setBusy(true);
    setError("");
    try {
      const res = await portalRequest(`/me/addresses/${encodeURIComponent(id)}/default`, {
        method: "POST",
      });
      if (!res.success) {
        setError(extractPortalError(res, "Could not update default address."));
        return;
      }
      setMessage("Default pickup address updated.");
      await loadAll();
    } finally {
      setBusy(false);
    }
  }

  async function deleteAddr(id: string) {
    setBusy(true);
    setError("");
    try {
      const res = await portalRequest(`/me/addresses/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.success) {
        setError(extractPortalError(res, "Could not remove address."));
        return;
      }
      setConfirmDeleteId(null);
      if (editingAddressId === id) resetAddressForm();
      setMessage("Address removed.");
      await loadAll();
    } finally {
      setBusy(false);
    }
  }

  async function updatePassword(e: FormEvent) {
    e.preventDefault();
    if (!currentPassword) {
      setError("Enter your current password.");
      return;
    }
    if (newPassword.length < 12 || new TextEncoder().encode(newPassword).length > 72) {
      setError("New password must be at least 12 characters (max 72 bytes).");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError("New password and confirmation do not match.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await portalRequest("/me/password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (!res.success) {
        setError(extractPortalError(res, "Unable to change password."));
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setMessage("Password updated successfully.");
    } finally {
      setBusy(false);
    }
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
            <div className="portal-heading-bar">
              <div>
                <p className="portal-eyebrow">ACCOUNT &amp; CONTACT SETTINGS</p>
                <h1>Profile, Saved Addresses &amp; Security</h1>
              </div>
              {!editingProfile && (
                <button
                  type="button"
                  className="outline-button"
                  onClick={() => setEditingProfile(true)}
                >
                  Edit Profile
                </button>
              )}
            </div>

            {error && <p className="form-feedback error" role="alert" style={{ marginBottom: 14 }}>{error}</p>}
            {message && <p className="form-feedback success" role="status" style={{ marginBottom: 14 }}>{message}</p>}

            <div className="portal-grid">
              <div>
                {/* Personal & Organization Information */}
                <section className="detail-info-card">
                  <div className="inline-actions" style={{ justifyContent: "space-between" }}>
                    <h2 style={{ margin: 0, fontSize: 19 }}>Personal &amp; Contact Information</h2>
                    {profile?.isEmailVerified && (
                      <span className="status-pill is-success">Verified Account</span>
                    )}
                  </div>

                  <form onSubmit={saveProfile} className="portal-form" noValidate>
                    <div className="portal-form-row-2">
                      <label>
                        Full Name *
                        <input
                          value={fullName}
                          disabled={!editingProfile || busy}
                          maxLength={160}
                          onChange={(e) => setFullName(e.target.value)}
                          required
                        />
                      </label>
                      <label>
                        Email Address {profile?.isEmailVerified ? "(Verified Login Identity)" : ""}
                        <input
                          type="email"
                          disabled={!editingProfile || Boolean(profile?.isEmailVerified) || busy}
                          maxLength={254}
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                        />
                      </label>
                    </div>

                    <div className="portal-form-row-2">
                      <label>
                        Primary Mobile Number
                        <input
                          type="tel"
                          disabled={!editingProfile || busy}
                          maxLength={20}
                          placeholder="+91 9876543210"
                          value={phoneNumber}
                          onChange={(e) => setPhoneNumber(e.target.value)}
                        />
                      </label>
                      <label>
                        Alternate Mobile Number (optional)
                        <input
                          type="tel"
                          disabled={!editingProfile || busy}
                          maxLength={20}
                          placeholder="Optional backup phone"
                          value={alternatePhone}
                          onChange={(e) => setAlternatePhone(e.target.value)}
                        />
                      </label>
                    </div>

                    <div className="portal-form-row-2">
                      <label>
                        Company / Farm / Mill Name (optional)
                        <input
                          disabled={!editingProfile || busy}
                          maxLength={160}
                          placeholder="e.g. GreenValley Dairy Farm"
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                        />
                      </label>
                      <label>
                        Customer Type
                        <select
                          disabled={!editingProfile || busy}
                          value={customerType}
                          onChange={(e) => setCustomerType(e.target.value)}
                        >
                          <option value="">Select category…</option>
                          {CUSTOMER_TYPES.map(([val, text]) => (
                            <option key={val} value={val}>
                              {text}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {editingProfile && (
                      <div className="inline-actions">
                        <button className="primary-button" type="submit" disabled={busy}>
                          {busy ? "Saving…" : "Save Changes"}
                        </button>
                        <button
                          type="button"
                          className="outline-button"
                          disabled={busy}
                          onClick={() => {
                            if (profile) syncProfileForm(profile);
                            setEditingProfile(false);
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </form>
                </section>

                {/* Saved Pickup Addresses */}
                <section className="portal-section-block">
                  <div className="inline-actions" style={{ justifyContent: "space-between", marginBottom: 12 }}>
                    <h2 style={{ margin: 0, fontSize: 19 }}>
                      Saved Sample Pickup Addresses ({addresses.length})
                    </h2>
                    {editingAddressId && (
                      <button type="button" className="view-detail-btn" onClick={resetAddressForm}>
                        + Add Another Address
                      </button>
                    )}
                  </div>

                  {addresses.length === 0 ? (
                    <div className="portal-empty" style={{ padding: 20 }}>
                      <p>No saved addresses yet. Add one below for doorstep pickup or courier booking.</p>
                    </div>
                  ) : (
                    addresses.map((addr) => (
                      <article key={addr.id} className="portal-list-row">
                        <div>
                          <div className="inline-actions" style={{ marginBottom: 4 }}>
                            <strong>{addr.label || addr.recipientName}</strong>
                            {addr.addressType && (
                              <span className="status-pill is-subtle">{addr.addressType.replaceAll("_", " ")}</span>
                            )}
                            {addr.isDefault && <span className="status-pill is-success">Default</span>}
                          </div>
                          <small>
                            Contact: {addr.recipientName}
                            {addr.phone ? ` · ${addr.phone}` : ""}
                          </small>
                          <small>
                            {addr.addressLine1}
                            {addr.addressLine2 ? `, ${addr.addressLine2}` : ""}
                            {addr.landmark ? `, Near ${addr.landmark}` : ""}
                          </small>
                          <small>
                            {[addr.city, addr.district, addr.state].filter(Boolean).join(", ")} –{" "}
                            {addr.postalCode} ({addr.country || "IN"})
                          </small>
                          {addr.pickupInstructions && (
                            <small>Pickup note: {addr.pickupInstructions}</small>
                          )}
                        </div>
                        <div className="inline-actions">
                          <button
                            type="button"
                            className="view-detail-btn"
                            disabled={busy}
                            onClick={() => startEditAddress(addr)}
                          >
                            Edit
                          </button>
                          {!addr.isDefault && (
                            <button
                              type="button"
                              className="view-detail-btn"
                              disabled={busy}
                              onClick={() => void setDefault(addr.id)}
                            >
                              Set Default
                            </button>
                          )}
                          {confirmDeleteId === addr.id ? (
                            <>
                              <button
                                type="button"
                                className="btn-danger-outline"
                                disabled={busy}
                                onClick={() => void deleteAddr(addr.id)}
                              >
                                Confirm Remove
                              </button>
                              <button
                                type="button"
                                className="view-detail-btn"
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="btn-danger-outline"
                              disabled={busy}
                              onClick={() => setConfirmDeleteId(addr.id)}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </article>
                    ))
                  )}

                  <form
                    onSubmit={saveAddressForm}
                    className="portal-form detail-info-card"
                    style={{ marginTop: 16 }}
                    noValidate
                  >
                    <h3 style={{ margin: 0, fontSize: 17 }}>
                      {editingAddressId ? "Edit Saved Pickup Address" : "Add New Pickup Address"}
                    </h3>
                    <div className="portal-form-row-2">
                      <label>
                        Address Type
                        <select value={addressType} onChange={(e) => setAddressType(e.target.value)}>
                          {ADDRESS_TYPES.map(([val, text]) => (
                            <option key={val} value={val}>
                              {text}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Address Label (Home, Farm, Lab…)
                        <input
                          placeholder="e.g. North Dairy Shed"
                          maxLength={80}
                          value={label}
                          onChange={(e) => setLabel(e.target.value)}
                        />
                      </label>
                    </div>

                    <div className="portal-form-row-2">
                      <label>
                        Contact Person Name *
                        <input
                          placeholder="Full name at pickup location"
                          maxLength={160}
                          value={recipientName}
                          onChange={(e) => setRecipientName(e.target.value)}
                          required
                        />
                      </label>
                      <label>
                        Contact Mobile Number
                        <input
                          type="tel"
                          placeholder="+91 9876543210"
                          maxLength={24}
                          value={addrPhone}
                          onChange={(e) => setAddrPhone(e.target.value)}
                        />
                      </label>
                    </div>

                    <div className="portal-form-row-2">
                      <label>
                        Address Line 1 *
                        <input
                          placeholder="House / Plot / Farm / Street"
                          maxLength={240}
                          value={addressLine1}
                          onChange={(e) => setAddressLine1(e.target.value)}
                          required
                        />
                      </label>
                      <label>
                        Address Line 2 (optional)
                        <input
                          placeholder="Area / Locality / Industrial Estate"
                          maxLength={240}
                          value={addressLine2}
                          onChange={(e) => setAddressLine2(e.target.value)}
                        />
                      </label>
                    </div>

                    <div className="portal-form-row-3">
                      <label>
                        Landmark (optional)
                        <input
                          placeholder="Near Milk Chilling Unit"
                          maxLength={160}
                          value={landmark}
                          onChange={(e) => setLandmark(e.target.value)}
                        />
                      </label>
                      <label>
                        City / Town *
                        <input
                          placeholder="City"
                          maxLength={100}
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          required
                        />
                      </label>
                      <label>
                        District (optional)
                        <input
                          placeholder="District"
                          maxLength={100}
                          value={district}
                          onChange={(e) => setDistrict(e.target.value)}
                        />
                      </label>
                    </div>

                    <div className="portal-form-row-3">
                      <label>
                        State *
                        <input
                          placeholder="State"
                          maxLength={100}
                          value={stateName}
                          onChange={(e) => setStateName(e.target.value)}
                          required
                        />
                      </label>
                      <label>
                        Country Code
                        <input
                          placeholder="IN"
                          maxLength={2}
                          value={country}
                          onChange={(e) => setCountry(e.target.value.toUpperCase())}
                        />
                      </label>
                      <label>
                        6-Digit PIN Code *
                        <input
                          placeholder="226001"
                          inputMode="numeric"
                          maxLength={6}
                          value={postalCode}
                          onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                          required
                        />
                      </label>
                    </div>

                    <label>
                      Sample Pickup Instructions (optional)
                      <textarea
                        rows={2}
                        maxLength={300}
                        placeholder="Gate timing, cold-box location, or call upon arrival instructions"
                        value={pickupInstructions}
                        onChange={(e) => setPickupInstructions(e.target.value)}
                      />
                    </label>

                    <label style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <input
                        type="checkbox"
                        style={{ width: "auto" }}
                        checked={makeDefault}
                        onChange={(e) => setMakeDefault(e.target.checked)}
                      />
                      Set as my default sample pickup address
                    </label>

                    <div className="inline-actions">
                      <button type="submit" className="primary-button" disabled={busy}>
                        {busy
                          ? "Saving…"
                          : editingAddressId
                            ? "Update Address"
                            : "Add Pickup Address"}
                      </button>
                      {editingAddressId && (
                        <button type="button" className="outline-button" onClick={resetAddressForm}>
                          Cancel Edit
                        </button>
                      )}
                    </div>
                  </form>
                </section>
              </div>

              <div style={{ display: "grid", gap: 18 }}>
                <aside className="portal-summary">
                  <div className="inline-actions" style={{ justifyContent: "space-between" }}>
                    <h3>Notifications</h3>
                    {notifications.some((n) => !n.readAt) && (
                      <button
                        type="button"
                        className="view-detail-btn"
                        onClick={() => void markNotificationsRead()}
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <p>No notifications yet.</p>
                  ) : (
                    notifications.map((n) => (
                      <div key={n.id} style={{ padding: "8px 0", borderBottom: "1px solid #e2e8f0" }}>
                        <strong style={{ fontSize: 13.5 }}>{n.title}</strong>
                        <p style={{ margin: "2px 0", fontSize: 13 }}>{n.body}</p>
                        <small style={{ color: "#64748b" }}>
                          {new Date(n.createdAt).toLocaleString("en-IN")}
                        </small>
                      </div>
                    ))
                  )}
                </aside>

                <aside className="portal-summary">
                  <h3>Account Security</h3>
                  <p>Update your Customer Portal login password (minimum 12 characters).</p>
                  <form onSubmit={updatePassword} className="portal-form" noValidate>
                    <label>
                      Current Password
                      <div className="password-field-wrap">
                        <input
                          type={showCurrentPw ? "text" : "password"}
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          autoComplete="current-password"
                          required
                        />
                        <button
                          type="button"
                          className="password-toggle-btn"
                          aria-label={showCurrentPw ? "Hide current password" : "Show current password"}
                          onClick={() => setShowCurrentPw((p) => !p)}
                        >
                          {showCurrentPw ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                    </label>
                    <label>
                      New Password
                      <div className="password-field-wrap">
                        <input
                          type={showNewPw ? "text" : "password"}
                          minLength={12}
                          maxLength={72}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          autoComplete="new-password"
                          required
                        />
                        <button
                          type="button"
                          className="password-toggle-btn"
                          aria-label={showNewPw ? "Hide new password" : "Show new password"}
                          onClick={() => setShowNewPw((p) => !p)}
                        >
                          {showNewPw ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                    </label>
                    <label>
                      Confirm New Password
                      <input
                        type={showNewPw ? "text" : "password"}
                        minLength={12}
                        maxLength={72}
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        autoComplete="new-password"
                        required
                      />
                    </label>
                    <div>
                      <button type="submit" className="outline-button" disabled={busy}>
                        Change Password
                      </button>
                    </div>
                  </form>
                </aside>
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
