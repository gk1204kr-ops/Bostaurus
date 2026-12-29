"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { extractPortalError, notifyAuthChanged, portalRequest } from "@/lib/portal";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function CustomerRegisterPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"register" | "verify">("register");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submitRegister(e: FormEvent) {
    e.preventDefault();
    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 2 || cleanName.length > 160) {
      setError("Full name must be between 2 and 160 characters.");
      return;
    }
    if (!EMAIL_RE.test(cleanEmail) || cleanEmail.length > 254) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 12 || new TextEncoder().encode(password).length > 72) {
      setError("Password must be at least 12 characters (max 72 bytes).");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await portalRequest("/auth/mobile/register", {
        method: "POST",
        body: JSON.stringify({
          fullName: cleanName,
          email: cleanEmail,
          password,
          verificationMethod: "EMAIL_OTP",
        }),
      });
      if (!res.success) {
        setError(extractPortalError(res, "Registration failed."));
        return;
      }
      setNotice("Account created! Enter the 6-digit verification code sent to your email.");
      setMode("verify");
    } catch {
      setError("Network error during registration.");
    } finally {
      setBusy(false);
    }
  }

  async function submitVerify(e: FormEvent) {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = code.trim();
    if (!EMAIL_RE.test(cleanEmail)) {
      setError("Enter your registered email address.");
      return;
    }
    if (!/^\d{6}$/.test(cleanCode)) {
      setError("Enter the 6-digit verification code.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await portalRequest("/auth/mobile/verify-email", {
        method: "POST",
        body: JSON.stringify({ email: cleanEmail, code: cleanCode }),
      });
      if (!res.success) {
        setError(extractPortalError(res, "Invalid or expired verification code."));
        return;
      }
      notifyAuthChanged();
      router.push("/portal/bookings");
      router.refresh();
    } catch {
      setError("Network error while verifying email.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="content-section shell portal-shell">
      <div className="portal-card" style={{ maxWidth: 500, margin: "0 auto" }}>
        <p className="portal-eyebrow">CUSTOMER ACCOUNT</p>
        <div className="catalogue-view-tabs" style={{ marginBottom: 16 }}>
          <button
            type="button"
            className={mode === "register" ? "active" : ""}
            onClick={() => setMode("register")}
          >
            Create Account
          </button>
          <button
            type="button"
            className={mode === "verify" ? "active" : ""}
            onClick={() => setMode("verify")}
          >
            Verify Email Code
          </button>
        </div>

        {mode === "register" ? (
          <form onSubmit={submitRegister} className="portal-form" noValidate>
            <h1>Register for Bostaurus Lab</h1>
            <label>
              Full Name
              <input
                value={fullName}
                maxLength={160}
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
                required
              />
            </label>
            <label>
              Password (minimum 12 characters)
              <div className="password-field-wrap">
                <input
                  type={showPassword ? "text" : "password"}
                  minLength={12}
                  maxLength={72}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>
              </div>
            </label>
            <label>
              Confirm Password
              <div className="password-field-wrap">
                <input
                  type={showConfirm ? "text" : "password"}
                  minLength={12}
                  maxLength={72}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                  onClick={() => setShowConfirm((prev) => !prev)}
                >
                  {showConfirm ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>
              </div>
            </label>
            {error && <p className="form-feedback error" role="alert">{error}</p>}
            <div>
              <button className="primary-button" type="submit" disabled={busy}>
                {busy ? "Creating Account…" : "Create Account"}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={submitVerify} className="portal-form" noValidate>
            <h1>Verify Email Code</h1>
            {notice && <p className="form-feedback success" role="status">{notice}</p>}
            <label>
              Email Address
              <input
                type="email"
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <label>
              6-Digit Code
              <input
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                required
              />
            </label>
            {error && <p className="form-feedback error" role="alert">{error}</p>}
            <button className="primary-button" type="submit" disabled={busy}>
              {busy ? "Verifying…" : "Verify & Continue"}
            </button>
          </form>
        )}

        <div style={{ marginTop: 16 }}>
          <Link href="/portal/login">Already have an account? Sign in →</Link>
        </div>
      </div>
    </main>
  );
}
