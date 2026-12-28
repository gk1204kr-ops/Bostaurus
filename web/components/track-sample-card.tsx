"use client";

import { useState, type FormEvent } from "react";

type Milestone = {
  key: string;
  label: string;
  completed: boolean;
  active?: boolean;
  timestamp: string | null;
};

type TrackingResult = {
  bookingNumber: string;
  status: string;
  sampleCount: number;
  reportAvailable: boolean;
  reportNumber: string | null;
  milestones: Milestone[];
};

export function TrackSampleCard({ platformUrl }: { platformUrl: string }) {
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<TrackingResult | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const trimmedCode = code.trim().toUpperCase();
    const trimmedEmail = email.trim().toLowerCase();
    if (trimmedCode.length < 3 || trimmedCode.length > 64 || !/^[A-Z0-9-]+$/.test(trimmedCode)) {
      setError(
        "Enter a valid booking number or sample ID (3–64 characters, letters, numbers, and hyphens only).",
      );
      setResult(null);
      return;
    }
    if (trimmedEmail && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) || trimmedEmail.length > 254)) {
      setError("Enter a valid email address or leave email blank.");
      setResult(null);
      return;
    }
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const params = new URLSearchParams({ code: trimmedCode });
      if (trimmedEmail) params.set("email", trimmedEmail);
      const res = await fetch(
        `${platformUrl.replace(/\/+$/, "")}/api/v1/public/track?${params.toString()}`,
      );
      const body = (await res.json()) as {
        success?: boolean;
        data?: TrackingResult;
        error?: { message?: string; fields?: Record<string, string[]> };
      };
      if (!res.ok || !body.success || !body.data) {
        const fieldMsg = body.error?.fields
          ? Object.values(body.error.fields).flat()[0]
          : undefined;
        setError(fieldMsg ?? body.error?.message ?? "No matching booking or sample found.");
        return;
      }
      setResult(body.data);
    } catch {
      setError("Unable to reach tracking service right now.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="track-card">
      <h2>Track Your Sample</h2>
      <p>Enter your booking number or sample ID to check live progress.</p>
      <form onSubmit={submit} noValidate>
        <label htmlFor="tracking-id">Booking / Sample ID</label>
        <input
          id="tracking-id"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="e.g. BST-00000001 or BST-SMP-..."
          minLength={3}
          maxLength={64}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "tracking-error" : undefined}
          required
        />
        <div className="tracking-actions">
          <div>
            <label htmlFor="tracking-email">Email (optional)</label>
            <input
              id="tracking-email"
              type="email"
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter Email (Optional)"
            />
          </div>
          <button className="primary-button" type="submit" disabled={busy}>
            {busy ? "Checking…" : "Track Now"}
          </button>
        </div>
      </form>
      {error && (
        <p id="tracking-error" className="track-error" role="alert">
          {error}
        </p>
      )}
      {result && (
        <div className="track-result" aria-live="polite">
          <div className="track-result-head">
            <strong>{result.bookingNumber}</strong>
            <span>{result.status.replaceAll("_", " ")}</span>
          </div>
          <ul>
            {result.milestones.map((m) => (
              <li key={m.key} className={m.completed ? "done" : m.active ? "active" : ""}>
                <span>{m.completed ? "✓" : m.active ? "●" : "○"}</span>
                <span>{m.label}</span>
              </li>
            ))}
          </ul>
          <a href={`${platformUrl}/login`} target="_blank" rel="noreferrer">
            Open Full Portal →
          </a>
        </div>
      )}
    </article>
  );
}
