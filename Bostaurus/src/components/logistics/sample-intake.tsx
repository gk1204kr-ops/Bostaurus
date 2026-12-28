"use client";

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
      const result = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) throw new Error(result.error?.message ?? "Could not update sample");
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
    void send("receive", {
      receivedQuantity: String(form.get("receivedQuantity")),
      condition: String(form.get("condition")),
      ...(form.get("specimenContainer")
        ? { specimenContainer: String(form.get("specimenContainer")) }
        : {}),
      ...(form.get("notes") ? { notes: String(form.get("notes")) } : {}),
    });
  }
  function decide(event: FormEvent<HTMLFormElement>, action: "accept" | "reject") {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void send(
      action,
      action === "reject"
        ? {
            rejectionReason: String(form.get("rejectionReason")),
            ...(form.get("notes") ? { notes: String(form.get("notes")) } : {}),
          }
        : {
            ...(form.get("accessionNumber")
              ? { accessionNumber: String(form.get("accessionNumber")) }
              : {}),
            ...(form.get("barcode") ? { barcode: String(form.get("barcode")) } : {}),
            ...(form.get("notes") ? { notes: String(form.get("notes")) } : {}),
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
            <input name="receivedQuantity" inputMode="decimal" required />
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
            <input name="specimenContainer" />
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
              <input name="accessionNumber" />
            </label>
            <label>
              Barcode
              <input name="barcode" />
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
