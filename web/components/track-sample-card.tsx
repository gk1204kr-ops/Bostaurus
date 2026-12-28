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
    if (!code.trim() || busy) return;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const params = new URLSearchParams({ code: code.trim() });
      if (email.trim()) params.set("email", email.trim());
      const res = await fetch(
        `${platformUrl.replace(/\/+$/, "")}/api/v1/public/track?${params.toString()}`,
      );
      const body = (await res.json()) as {
        success?: boolean;
        data?: TrackingResult;
        error?: { message?: string };
      };
      if (!res.ok || !body.success || !body.data) {
        setError(body.error?.message ?? "No matching booking or sample found.");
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
      <form onSubmit={submit}>
        <label htmlFor="tracking-id">Booking / Sample ID</label>
        <input
          id="tracking-id"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="e.g. BST-00000001 or BST-SMP-..."
          required
        />
        <div className="tracking-actions">
          <div>
            <label htmlFor="tracking-email">Email (optional)</label>
            <input
              id="tracking-email"
              type="email"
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
        <p className="track-error" role="alert">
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
