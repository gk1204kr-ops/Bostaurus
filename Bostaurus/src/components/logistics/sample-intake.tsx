"use client";

import { extractApiErrorMessage } from "@/lib/form-validation";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function SampleIntake({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  async function send(action: string, body: object) {
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(`/api/v1/admin/samples/${encodeURIComponent(id)}/${action}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = (await response.json()) as unknown;
      if (!response.ok) throw new Error(extractApiErrorMessage(result, "Could not update sample"));
      setMessage("Sample updated.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update sample");
    } finally {
      setSaving(false);
    }
  }
  function receive(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const qty = String(form.get("receivedQuantity") ?? "").trim();
    if (!Number.isFinite(Number(qty)) || Number(qty) <= 0) {
      setMessage("Received quantity must be greater than zero.");
      return;
    }
    const specimenContainer = String(form.get("specimenContainer") ?? "").trim();
    const notes = String(form.get("notes") ?? "").trim();
    void send("receive", {
      receivedQuantity: qty,
      condition: String(form.get("condition")),
      ...(specimenContainer ? { specimenContainer } : {}),
      ...(notes ? { notes } : {}),
    });
  }
  function decide(event: FormEvent<HTMLFormElement>, action: "accept" | "reject") {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const rejectionReason = String(form.get("rejectionReason") ?? "").trim();
    const accessionNumber = String(form.get("accessionNumber") ?? "").trim().toUpperCase();
    const barcode = String(form.get("barcode") ?? "").trim().toUpperCase();
    const notes = String(form.get("notes") ?? "").trim();
    void send(
      action,
      action === "reject"
        ? {
            rejectionReason,
            ...(notes ? { notes } : {}),
          }
        : {
            ...(accessionNumber ? { accessionNumber } : {}),
            ...(barcode ? { barcode } : {}),
            ...(notes ? { notes } : {}),
          },
    );
  }
  return (
    <>
      {status === "EXPECTED" && (
        <form className="form-stack" onSubmit={receive}>
          <h2>Record receipt</h2>
          <label>
            Received quantity
            <input
              name="receivedQuantity"
              inputMode="decimal"
              required
              maxLength={13}
              pattern="[0-9]{1,9}(\.[0-9]{1,3})?"
              title="Enter a positive quantity with up to 3 decimal places."
            />
          </label>
          <label>
            Condition
            <select name="condition" required>
              {["ACCEPTABLE", "DAMAGED", "INSUFFICIENT", "CONTAMINATED", "OTHER"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            Container
            <input name="specimenContainer" maxLength={120} />
          </label>
          <label>
            Notes
            <textarea name="notes" maxLength={500} />
          </label>
          <button disabled={saving}>Record receipt</button>
        </form>
      )}
      {status === "RECEIVED" && (
        <div className="management-grid">
          <form className="form-stack" onSubmit={(event) => decide(event, "accept")}>
            <h2>Accept and accession</h2>
            <p>Leave identifiers blank to generate concurrency-safe values.</p>
            <label>
              Accession number
              <input
                name="accessionNumber"
                maxLength={40}
                pattern="[A-Za-z0-9][A-Za-z0-9-]{5,39}"
                title="Leave blank to auto-generate, or enter 6-40 alphanumeric characters/hyphens."
              />
            </label>
            <label>
              Barcode
              <input
                name="barcode"
                maxLength={40}
                pattern="[A-Za-z0-9][A-Za-z0-9-]{5,39}"
                title="Leave blank to auto-generate, or enter 6-40 alphanumeric characters/hyphens."
              />
            </label>
            <label>
              Notes
              <textarea name="notes" maxLength={500} />
            </label>
            <button disabled={saving}>Accept sample</button>
          </form>
          <form className="form-stack" onSubmit={(event) => decide(event, "reject")}>
            <h2>Reject sample</h2>
            <label>
              Rejection reason
              <textarea name="rejectionReason" minLength={3} maxLength={500} required />
            </label>
            <label>
              Notes
              <textarea name="notes" maxLength={500} />
            </label>
            <button disabled={saving}>Reject sample</button>
          </form>
        </div>
      )}
      {message && <p role="status">{message}</p>}
    </>
  );
}
