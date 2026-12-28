"use client";
import { StatusBadge } from "@/components/ui/status-badge";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/components/ui/data-table";
import { Icon } from "@/components/ui/icon";
import { extractApiErrorMessage } from "@/lib/form-validation";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Area = {
  id: string;
  zoneId: string;
  postalCode: string;
  isActive: boolean;
  customerArrangedCourierAvailable: boolean;
  bostaurusPickupAvailable: boolean;
  zone: { code: string; name: string };
};
type Zone = { id: string; code: string; name: string; isActive: boolean };

export function ServiceAreaManagement({
  areas,
  zones,
  canManage,
}: {
  areas: Area[];
  zones: Zone[];
  canManage: boolean;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function save(path: string, body: unknown, method: string): Promise<boolean> {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/admin/service-areas" + path, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(extractApiErrorMessage(result, "Unable to save."));
      }
      router.refresh();
      return true;
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to save.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {canManage && (
        <section className="overview-panel management-panel">
          <h2>Add postal code</h2>
          <form
            className="actions"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const data = new FormData(form);
              void save(
                "",
                {
                  zoneId: data.get("zoneId"),
                  postalCode: String(data.get("postalCode") ?? "").trim(),
                  customerArrangedCourierAvailable:
                    data.get("customerArrangedCourierAvailable") === "on",
                  bostaurusPickupAvailable: data.get("bostaurusPickupAvailable") === "on",
                },
                "POST",
              ).then((ok) => {
                if (ok) form.reset();
              });
            }}
          >
            <select name="zoneId" required aria-label="Zone">
              {zones
                .filter((zone) => zone.isActive)
                .map((zone) => (
                  <option key={zone.id} value={zone.id}>
                    {zone.name}
                  </option>
                ))}
            </select>
            <input
              name="postalCode"
              required
              minLength={6}
              maxLength={6}
              inputMode="numeric"
              pattern="[0-9]{6}"
              title="Enter a valid 6-digit PIN code"
              aria-label="Postal code"
              placeholder="6-digit PIN"
            />
            <label>
              <input type="checkbox" name="customerArrangedCourierAvailable" defaultChecked />{" "}
              Customer courier
            </label>
            <label>
              <input type="checkbox" name="bostaurusPickupAvailable" /> Bostaurus pickup
            </label>
            <button type="submit" disabled={busy || !zones.length}>
              Add
            </button>
          </form>
          {error && <p role="alert">{error}</p>}
        </section>
      )}
      <section className="overview-panel management-panel">
        <DataTable
          title="Postal codes"
          subtitle="Filter by PIN code, zone, courier option, pickup availability, or active status."
          columns={[
            { key: "code", label: "Code" },
            { key: "zone", label: "Zone", filter: "select" },
            { key: "courier", label: "Customer courier", filter: "select", filterOptions: ["Yes", "No"] },
            { key: "pickup", label: "Pickup", filter: "select", filterOptions: ["Yes", "No"] },
            { key: "status", label: "Status", filter: "select", filterOptions: ["Active", "Inactive"] },
            ...(canManage ? [{ key: "actions", label: "Actions", filter: "none" as const }] : []),
          ] as DataTableColumn[]}
          rows={areas.map((area): DataTableRow => ({
            id: area.id,
            cells: [
              area.postalCode,
              area.zone.name,
              area.customerArrangedCourierAvailable ? "Yes" : "No",
              area.bostaurusPickupAvailable ? "Yes" : "No",
              <StatusBadge key="s" status={area.isActive ? "ACTIVE" : "INACTIVE"} />,
              ...(canManage
                ? [
                    <div key="a" className="table-actions">
                      <button
                        type="button"
                        className={area.isActive ? "btn-danger" : ""}
                        disabled={busy}
                        onClick={() =>
                          void save(
                            "/" + area.id,
                            {
                              zoneId: area.zoneId,
                              postalCode: area.postalCode,
                              isActive: !area.isActive,
                              customerArrangedCourierAvailable:
                                area.customerArrangedCourierAvailable,
                              bostaurusPickupAvailable: area.bostaurusPickupAvailable,
                            },
                            "PATCH",
                          )
                        }
                      >
                        <Icon name="power" className="btn-icon" />
                        <span>{area.isActive ? "Deactivate" : "Activate"}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void save(
                            "/" + area.id,
                            {
                              zoneId: area.zoneId,
                              postalCode: area.postalCode,
                              isActive: area.isActive,
                              customerArrangedCourierAvailable:
                                !area.customerArrangedCourierAvailable,
                              bostaurusPickupAvailable: area.bostaurusPickupAvailable,
                            },
                            "PATCH",
                          )
                        }
                      >
                        <Icon name="toggle" className="btn-icon" />
                        <span>Toggle courier</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void save(
                            "/" + area.id,
                            {
                              zoneId: area.zoneId,
                              postalCode: area.postalCode,
                              isActive: area.isActive,
                              customerArrangedCourierAvailable:
                                area.customerArrangedCourierAvailable,
                              bostaurusPickupAvailable: !area.bostaurusPickupAvailable,
                            },
                            "PATCH",
                          )
                        }
                      >
                        <Icon name="toggle" className="btn-icon" />
                        <span>Toggle pickup</span>
                      </button>
                    </div>,
                  ]
                : []),
            ],
            filterValues: [
              area.postalCode,
              area.zone.name,
              area.customerArrangedCourierAvailable ? "Yes" : "No",
              area.bostaurusPickupAvailable ? "Yes" : "No",
              area.isActive ? "Active" : "Inactive",
              ...(canManage ? [""] : []),
            ],
          }))}
          searchPlaceholder="Search by PIN code or zone…"
          emptyMessage="No matching postal codes."
        />
      </section>
    </>
  );
}
