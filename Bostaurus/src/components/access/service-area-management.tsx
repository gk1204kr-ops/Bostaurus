"use client";
import { StatusBadge } from "@/components/ui/status-badge";
import { ClientPagination, paginateSlice } from "@/components/ui/client-pagination";
import { useMemo, useState } from "react";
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
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const router = useRouter();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? areas.filter((a) => `${a.postalCode} ${a.zone.name} ${a.zone.code}`.toLowerCase().includes(q))
      : areas;
  }, [areas, search]);

  const paged = paginateSlice(filtered, page, 10);

  async function save(path: string, body: unknown, method: string) {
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
        throw new Error(result.error?.message ?? "Unable to save.");
      }
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to save.");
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
                  postalCode: data.get("postalCode"),
                  customerArrangedCourierAvailable:
                    data.get("customerArrangedCourierAvailable") === "on",
                  bostaurusPickupAvailable: data.get("bostaurusPickupAvailable") === "on",
                },
                "POST",
              );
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
            <input name="postalCode" required pattern="[0-9]{6}" aria-label="Postal code" placeholder="6-digit PIN" />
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
        <div className="table-toolbar">
          <h2>Postal codes</h2>
          <label>
            Search postal codes
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="PIN code or zone…"
            />
          </label>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Zone</th>
                <th>Customer courier</th>
                <th>Pickup</th>
                <th>Status</th>
                {canManage && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {paged.rows.map((area) => (
                <tr key={area.id}>
                  <td>{area.postalCode}</td>
                  <td>{area.zone.name}</td>
                  <td>{area.customerArrangedCourierAvailable ? "Yes" : "No"}</td>
                  <td>{area.bostaurusPickupAvailable ? "Yes" : "No"}</td>
                  <td>
                    <StatusBadge status={area.isActive ? "ACTIVE" : "INACTIVE"} />
                  </td>
                  {canManage && (
                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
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
                          {area.isActive ? "Deactivate" : "Activate"}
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
                          Toggle courier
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
                          Toggle pickup
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!filtered.length && <p>No matching postal codes.</p>}
        <ClientPagination
          page={paged.page}
          pageSize={paged.pageSize}
          total={paged.total}
          onPageChange={setPage}
        />
      </section>
    </>
  );
}
