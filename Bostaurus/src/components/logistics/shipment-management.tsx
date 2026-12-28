"use client";

import { extractApiErrorMessage } from "@/lib/form-validation";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function ShipmentManagement({
  id,
  status,
  flow,
}: {
  id: string;
  status: string;
  flow: string;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    const form = new FormData(event.currentTarget);
    const next = String(form.get("status"));
    const body: Record<string, string> = { status: next };
    for (const key of [
      "courierProvider",
      "trackingNumber",
      "pickupReference",
      "scheduledPickupAt",
      "pickedUpAt",
      "dispatchedAt",
      "deliveredAt",
      "remarks",
    ]) {
      const value = String(form.get(key) ?? "").trim();
      if (value) body[key] = key.endsWith("At") ? new Date(value).toISOString() : value;
    }
    try {
      const response = await fetch(`/api/v1/admin/shipments/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = (await response.json()) as unknown;
      if (!response.ok) throw new Error(extractApiErrorMessage(result, "Could not update shipment"));
      setMessage("Shipment updated.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update shipment");
    } finally {
      setSaving(false);
    }
  }
  const options: Record<string, string[]> = {
    PICKUP_REQUESTED: ["PICKUP_SCHEDULED", "CANCELLED", "EXCEPTION"],
    PICKUP_SCHEDULED: ["PICKED_UP", "CANCELLED", "EXCEPTION"],
    PICKED_UP: ["IN_TRANSIT", "EXCEPTION"],
    IN_TRANSIT: ["DELIVERED", "EXCEPTION"],
    DELIVERED: ["RECEIVED", "EXCEPTION"],
    EXCEPTION: ["IN_TRANSIT", "CANCELLED"],
  };
  const next = options[status] ?? [];
  if (!next.length) return <p>This shipment has no further logistics transition.</p>;
  return (
    <form className="form-stack" onSubmit={submit}>
      <label>
        Next status
        <select name="status" required defaultValue="">
          <option value="" disabled>
            Select transition
          </option>
          {next.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
      </label>
      {flow === "BOSTAURUS_PICKUP" && (
        <>
          <label>
            Courier provider
            <input name="courierProvider" maxLength={120} />
          </label>
          <label>
            Pickup reference
            <input name="pickupReference" maxLength={120} />
          </label>
          <label>
            Scheduled pickup
            <input name="scheduledPickupAt" type="datetime-local" />
          </label>
          <label>
            Picked up at
            <input name="pickedUpAt" type="datetime-local" />
          </label>
        </>
      )}
      <label>
        Tracking / AWB
        <input name="trackingNumber" maxLength={120} />
      </label>
      <label>
        Dispatched at
        <input name="dispatchedAt" type="datetime-local" />
      </label>
      <label>
        Delivered at
        <input name="deliveredAt" type="datetime-local" />
      </label>
      <label>
        Remarks
        <textarea name="remarks" maxLength={500} />
      </label>
      <button disabled={saving} type="submit">
        {saving ? "Saving…" : "Apply transition"}
      </button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
