"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { extractPortalError, notifyAuthChanged, portalRequest } from "@/lib/portal";

export default function CustomerLoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    const idTrimmed = identifier.trim();
    if (!idTrimmed || !password) {
      setError("Enter your registered email or mobile number and password.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await portalRequest<{ principal?: { accountType?: string } }>(
        "/auth/mobile/login",
        {
          method: "POST",
          body: JSON.stringify({ identifier: idTrimmed, password }),
        },
      );
      if (!res.success) {
        setError(extractPortalError(res, "Invalid credentials. Check your email and password."));
        return;
      }
      if (res.data?.principal?.accountType === "STAFF") {
        await portalRequest("/auth/mobile/logout", { method: "POST" });
        setError("This is the Customer Portal. Staff members must sign in at the Admin Portal.");
        return;
      }
      notifyAuthChanged();
      const next =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("next")
          : null;
      router.push(next && next.startsWith("/") ? next : "/portal/bookings");
      router.refresh();
    } catch {
      setError("Network error while signing in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="content-section shell portal-shell">
      <div className="portal-card" style={{ maxWidth: 480, margin: "0 auto" }}>
        <p className="portal-eyebrow">CUSTOMER PORTAL</p>
        <h1>Sign In to Bostaurus Lab</h1>
        <p>Book laboratory tests, manage sample pickups, and download verified PDF reports.</p>

        <form onSubmit={submit} className="portal-form" noValidate>
          <label>
            Email Address or Mobile Number
            <input
              name="identifier"
              maxLength={254}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="customer@example.com"
              autoComplete="username"
              required
            />
          </label>
          <label>
            Password
            <div className="password-field-wrap">
              <input
                name="password"
                type={showPassword ? "text" : "password"}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="password-toggle-btn"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
          </label>
          {error && (
            <p className="form-feedback error" role="alert">
              {error}
            </p>
          )}
          <div>
            <button className="primary-button" type="submit" disabled={busy}>
              {busy ? "Signing in…" : "Sign In"}
            </button>
          </div>
        </form>

        <div className="inline-actions" style={{ marginTop: 18, justifyContent: "space-between" }}>
          <Link href="/portal/register">Create Customer Account</Link>
          <Link href="/portal/register?mode=verify">Verify Email Code</Link>
        </div>
      </div>
    </main>
  );
}
