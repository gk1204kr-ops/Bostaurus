"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { StatusBadge } from "@/components/ui/status-badge";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/components/ui/data-table";
import { Icon } from "@/components/ui/icon";
import { writeCatalogue } from "./requests";

type Price = {
  id: string;
  amount: string;
  currency: string;
  effectiveFrom: string | Date;
  effectiveTo: string | Date | null;
  isActive: boolean;
};
type PricedItem = {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  prices: Price[];
};

function localDate(value: string | Date | null) {
  if (!value) return "Open ended";
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );
}

function toLocalInputValue(value: string | Date | null) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function currentPrice(item: PricedItem) {
  const now = Date.now();
  return item.prices.find((price) => {
    const start = new Date(price.effectiveFrom).getTime();
    const end = price.effectiveTo
      ? new Date(price.effectiveTo).getTime()
      : Number.POSITIVE_INFINITY;
    return price.isActive && start <= now && end > now;
  });
}

export function PricingManagement({
  tests,
  packages,
  canManage,
}: {
  tests: PricedItem[];
  packages: PricedItem[];
  canManage: boolean;
}) {
  const [kind, setKind] = useState<"tests" | "packages">("tests");
  const [addingFor, setAddingFor] = useState<PricedItem | null>(null);
  const [historyFor, setHistoryFor] = useState<PricedItem | null>(null);
  const [editing, setEditing] = useState<{ kind: "test" | "package"; price: Price } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();
  const source = kind === "tests" ? tests : packages;
  const priced = source.filter((item) => currentPrice(item)).length;

  async function write(path: string, method: string, body: unknown): Promise<boolean> {
    setBusy(true);
    setMessage("");
    try {
      await writeCatalogue(path, method, body);
      setMessage("Pricing saved.");
      setEditing(null);
      setAddingFor(null);
      router.refresh();
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to save price.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function createPrice(event: FormEvent<HTMLFormElement>, item: PricedItem) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const effectiveFrom = String(data.get("effectiveFrom") ?? "");
    const effectiveTo = String(data.get("effectiveTo") ?? "").trim();
    if (effectiveTo && new Date(effectiveTo) <= new Date(effectiveFrom)) {
      setMessage("Effective end date must be after the start date.");
      return;
    }
    const saved = await write(`${kind}/${item.id}/prices`, "POST", {
      amount: String(data.get("amount") ?? "").trim(),
      currency: String(data.get("currency") ?? "").trim().toUpperCase(),
      effectiveFrom,
      effectiveTo: effectiveTo || null,
    });
    if (saved) form.reset();
  }

  return (
    <div className="pricing-workspace">
      <section className="pricing-summary" aria-label="Pricing summary">
        <article>
          <span>Catalogue items</span>
          <strong>{source.length}</strong>
        </article>
        <article>
          <span>Currently priced</span>
          <strong>{priced}</strong>
        </article>
        <article>
          <span>Need a price</span>
          <strong>{source.length - priced}</strong>
        </article>
      </section>
      <section className="overview-panel management-panel pricing-toolbar">
        <div className="segmented-control" aria-label="Pricing type">
          <button
            type="button"
            className={kind === "tests" ? "active" : ""}
            onClick={() => setKind("tests")}
          >
            Tests
          </button>
          <button
            type="button"
            className={kind === "packages" ? "active" : ""}
            onClick={() => setKind("packages")}
          >
            Packages
          </button>
        </div>
      </section>
      {message && <p role="status">{message}</p>}
      <section className="overview-panel management-panel">
        <DataTable
          key={kind}
          title={kind === "tests" ? "Test Pricing" : "Package Pricing"}
          subtitle="Filter by item name, code, current price, effective date, or pricing status."
          columns={[
            { key: "item", label: "Item" },
            { key: "price", label: "Current Price" },
            { key: "effective", label: "Effective From" },
            { key: "status", label: "Status", filter: "select", filterOptions: ["Active", "Not Priced"] },
            { key: "history", label: "History", filter: "none" },
            ...(canManage ? [{ key: "actions", label: "Actions", filter: "none" as const }] : []),
          ] as DataTableColumn[]}
          rows={source.map((item): DataTableRow => {
            const current = currentPrice(item);
            const priceText = current ? `${current.currency} ${current.amount}` : "—";
            const dateText = current ? localDate(current.effectiveFrom) : "Not scheduled";
            const statusText = current ? "Active" : "Not Priced";
            return {
              id: item.id,
              cells: [
                <span key="i">
                  <strong>{item.name}</strong>
                  <small>{item.code}</small>
                </span>,
                priceText,
                dateText,
                <StatusBadge key="s" status={current ? "ACTIVE" : "NOT PRICED"} />,
                <button key="h" type="button" onClick={() => setHistoryFor(item)}>
                  <Icon name="eye" className="btn-icon" />
                  <span>View ({item.prices.length})</span>
                </button>,
                ...(canManage
                  ? [
                      <button
                        key="a"
                        type="button"
                        className="btn-primary"
                        disabled={busy}
                        onClick={() => setAddingFor(item)}
                      >
                        <Icon name="plus" className="btn-icon" />
                        <span>Add effective price</span>
                      </button>,
                    ]
                  : []),
              ],
              filterValues: [
                `${item.name} ${item.code}`,
                priceText,
                dateText,
                statusText,
                "",
                ...(canManage ? [""] : []),
              ],
              sortValues: [
                item.name,
                Number(current?.amount ?? -1),
                current ? new Date(current.effectiveFrom).getTime() : 0,
                statusText,
                item.prices.length,
                ...(canManage ? [""] : []),
              ],
            };
          })}
          searchPlaceholder="Search by name or code…"
          emptyMessage="No matching pricing records."
        />
      </section>

      {addingFor && (
        <dialog open className="pricing-dialog">
          <form className="form-stack" onSubmit={(event) => void createPrice(event, addingFor)}>
            <h2>Add price — {addingFor.name}</h2>
            <fieldset disabled={busy}>
              <label>
                Amount
                <input
                  name="amount"
                  required
                  inputMode="decimal"
                  maxLength={13}
                  pattern="[0-9]{1,10}(\.[0-9]{1,2})?"
                  title="Enter a positive amount with up to 2 decimal places."
                  placeholder="0.00"
                />
              </label>
              <label>
                Currency
                <input
                  name="currency"
                  required
                  defaultValue="INR"
                  minLength={3}
                  maxLength={3}
                  pattern="[A-Za-z]{3}"
                  title="Enter a 3-letter currency code such as INR."
                />
              </label>
              <label>
                Starts
                <input name="effectiveFrom" required type="datetime-local" />
              </label>
              <label>
                Ends (optional)
                <input name="effectiveTo" type="datetime-local" />
              </label>
              <div className="actions">
                <button type="submit">Save new price</button>
                <button type="button" onClick={() => setAddingFor(null)}>
                  Cancel
                </button>
              </div>
            </fieldset>
          </form>
        </dialog>
      )}

      {historyFor && (
        <dialog open className="pricing-dialog">
          <h2>Price history — {historyFor.name}</h2>
          {!historyFor.prices.length && <p>No price history yet.</p>}
          {historyFor.prices.map((price) => (
            <div className="price-history-row" key={price.id}>
              <div>
                <strong>
                  {price.currency} {price.amount}
                </strong>
                <small>
                  {localDate(price.effectiveFrom)} → {localDate(price.effectiveTo)}
                </small>
              </div>
              <StatusBadge status={price.isActive ? "ACTIVE" : "INACTIVE"} />
              {canManage && (
                <button
                  type="button"
                  onClick={() => {
                    setHistoryFor(null);
                    setEditing({ kind: kind === "tests" ? "test" : "package", price });
                  }}
                >
                  Edit
                </button>
              )}
            </div>
          ))}
          <div className="actions" style={{ marginTop: 14 }}>
            <button type="button" onClick={() => setHistoryFor(null)}>
              Close
            </button>
          </div>
        </dialog>
      )}

      {editing && (
        <dialog open className="pricing-dialog">
          <form
            className="form-stack"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const effectiveFrom = String(data.get("effectiveFrom") ?? "");
              const effectiveTo = String(data.get("effectiveTo") ?? "").trim();
              if (effectiveTo && new Date(effectiveTo) <= new Date(effectiveFrom)) {
                setMessage("Effective end date must be after the start date.");
                return;
              }
              void write(`${editing.kind}-prices/${editing.price.id}`, "PATCH", {
                amount: String(data.get("amount") ?? "").trim(),
                currency: String(data.get("currency") ?? "").trim().toUpperCase(),
                effectiveFrom,
                effectiveTo: effectiveTo || null,
                isActive: data.get("isActive") === "on",
              });
            }}
          >
            <h2>Edit effective price</h2>
            <fieldset disabled={busy}>
              <label>
                Amount
                <input
                  name="amount"
                  required
                  inputMode="decimal"
                  maxLength={13}
                  pattern="[0-9]{1,10}(\.[0-9]{1,2})?"
                  title="Enter a positive amount with up to 2 decimal places."
                  defaultValue={editing.price.amount}
                />
              </label>
              <label>
                Currency
                <input
                  name="currency"
                  required
                  defaultValue={editing.price.currency}
                  minLength={3}
                  maxLength={3}
                  pattern="[A-Za-z]{3}"
                  title="Enter a 3-letter currency code such as INR."
                />
              </label>
              <label>
                Starts
                <input
                  name="effectiveFrom"
                  type="datetime-local"
                  required
                  defaultValue={toLocalInputValue(editing.price.effectiveFrom)}
                />
              </label>
              <label>
                Ends
                <input
                  name="effectiveTo"
                  type="datetime-local"
                  defaultValue={toLocalInputValue(editing.price.effectiveTo)}
                />
              </label>
              <label className="checkbox-row">
                <input name="isActive" type="checkbox" defaultChecked={editing.price.isActive} />{" "}
                Active
              </label>
              <div className="actions">
                <button type="submit">Save changes</button>
                <button type="button" onClick={() => setEditing(null)}>
                  Cancel
                </button>
              </div>
            </fieldset>
          </form>
        </dialog>
      )}
    </div>
  );
}
