"use client";

import { type FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { StatusBadge } from "@/components/ui/status-badge";
import { ClientPagination, paginateSlice } from "@/components/ui/client-pagination";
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
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [addingFor, setAddingFor] = useState<PricedItem | null>(null);
  const [historyFor, setHistoryFor] = useState<PricedItem | null>(null);
  const [editing, setEditing] = useState<{ kind: "test" | "package"; price: Price } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();
  const source = kind === "tests" ? tests : packages;
  const items = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query
      ? source.filter((item) => `${item.code} ${item.name}`.toLowerCase().includes(query))
      : source;
  }, [search, source]);
  const paged = paginateSlice(items, page, 10);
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
    const saved = await write(`${kind}/${item.id}/prices`, "POST", {
      amount: data.get("amount"),
      currency: data.get("currency"),
      effectiveFrom: data.get("effectiveFrom"),
      effectiveTo: data.get("effectiveTo") || null,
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
            onClick={() => {
              setKind("tests");
              setPage(1);
            }}
          >
            Tests
          </button>
          <button
            type="button"
            className={kind === "packages" ? "active" : ""}
            onClick={() => {
              setKind("packages");
              setPage(1);
            }}
          >
            Packages
          </button>
        </div>
        <label>
          Search pricing
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Name or code"
          />
        </label>
      </section>
      {message && <p role="status">{message}</p>}
      <section className="overview-panel management-panel">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th>Current Price</th>
                <th>Effective From</th>
                <th>Status</th>
                <th>History</th>
                {canManage && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {paged.rows.map((item) => {
                const current = currentPrice(item);
                return (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.name}</strong>
                      <small>{item.code}</small>
                    </td>
                    <td>{current ? `${current.currency} ${current.amount}` : "—"}</td>
                    <td>{current ? localDate(current.effectiveFrom) : "Not scheduled"}</td>
                    <td>
                      <StatusBadge status={current ? "ACTIVE" : "NOT PRICED"} />
                    </td>
                    <td>
                      <button type="button" onClick={() => setHistoryFor(item)}>
                        View ({item.prices.length})
                      </button>
                    </td>
                    {canManage && (
                      <td>
                        <button type="button" disabled={busy} onClick={() => setAddingFor(item)}>
                          Add effective price
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!items.length && <p>No matching pricing records.</p>}
        <ClientPagination
          page={paged.page}
          pageSize={paged.pageSize}
          total={paged.total}
          onPageChange={setPage}
        />
      </section>

      {addingFor && (
        <dialog open className="pricing-dialog">
          <form className="form-stack" onSubmit={(event) => void createPrice(event, addingFor)}>
            <h2>Add price — {addingFor.name}</h2>
            <fieldset disabled={busy}>
              <label>
                Amount
                <input name="amount" required inputMode="decimal" placeholder="0.00" />
              </label>
              <label>
                Currency
                <input name="currency" required defaultValue="INR" maxLength={3} />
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
              void write(`${editing.kind}-prices/${editing.price.id}`, "PATCH", {
                amount: data.get("amount"),
                currency: data.get("currency"),
                effectiveFrom: data.get("effectiveFrom"),
                effectiveTo: data.get("effectiveTo") || null,
                isActive: data.get("isActive") === "on",
              });
            }}
          >
            <h2>Edit effective price</h2>
            <fieldset disabled={busy}>
              <label>
                Amount
                <input name="amount" required defaultValue={editing.price.amount} />
              </label>
              <label>
                Currency
                <input
                  name="currency"
                  required
                  defaultValue={editing.price.currency}
                  maxLength={3}
                />
              </label>
              <label>
                Starts
                <input
                  name="effectiveFrom"
                  type="datetime-local"
                  required
                  defaultValue={new Date(editing.price.effectiveFrom).toISOString().slice(0, 16)}
                />
              </label>
              <label>
                Ends
                <input
                  name="effectiveTo"
                  type="datetime-local"
                  defaultValue={
                    editing.price.effectiveTo
                      ? new Date(editing.price.effectiveTo).toISOString().slice(0, 16)
                      : ""
                  }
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
