"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { StatusBadge } from "@/components/ui/status-badge";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/components/ui/data-table";
import { Icon } from "@/components/ui/icon";
import { writeCatalogue } from "./requests";

type TestChoice = { id: string; code: string; name: string };
type Package = {
  id: string;
  code: string;
  name: string;
  tests: { code: string; name: string }[];
  currentPrice: { amount: string | null; currency: string } | null;
};

async function write(path: string, method: string, body: unknown) {
  await writeCatalogue(path, method, body);
}

export function PackageManagement({
  packages,
  tests,
  canManage,
  canPrice,
}: {
  packages: Package[];
  tests: TestChoice[];
  canManage: boolean;
  canPrice: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [activePackage, setActivePackage] = useState<Package | null>(null);
  const router = useRouter();

  async function submit(action: () => Promise<void>, form?: HTMLFormElement) {
    setBusy(true);
    setMessage("");
    try {
      await action();
      form?.reset();
      setMessage("Saved.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {message && <p role="status">{message}</p>}
      {canManage && (
        <section className="overview-panel management-panel">
          <h2>Create package</h2>
          <form
            className="form-stack"
            onSubmit={(event: FormEvent<HTMLFormElement>) => {
              event.preventDefault();
              const form = event.currentTarget;
              const data = new FormData(form);
              void submit(
                () =>
                  write("packages", "POST", {
                    code: data.get("code"),
                    name: data.get("name"),
                    description: data.get("description") || null,
                  }),
                form,
              );
            }}
          >
            <fieldset disabled={busy}>
              <label>
                Code (required)
                <input
                  name="code"
                  required
                  minLength={2}
                  pattern={"[A-Za-z0-9_\\-]{2,40}"}
                  maxLength={40}
                  title="Use 2–40 letters, numbers, underscores, or hyphens."
                />
              </label>
              <label>
                Name (required)
                <input name="name" required maxLength={160} />
              </label>
              <label>
                Description
                <textarea name="description" maxLength={2000} />
              </label>
              <button type="submit">Create package</button>
            </fieldset>
          </form>
        </section>
      )}
      <section className="overview-panel management-panel">
        <DataTable
          title="Packages"
          subtitle="Filter packages by name, code, included tests, price, or status."
          columns={[
            { key: "pkg", label: "Package" },
            { key: "tests", label: "Included Tests" },
            { key: "price", label: "Current Price" },
            { key: "status", label: "Status", filter: "select", filterOptions: ["Active", "Not Priced"] },
            ...(canManage || canPrice
              ? [{ key: "actions", label: "Actions", filter: "none" as const }]
              : []),
          ] as DataTableColumn[]}
          rows={packages.map((item): DataTableRow => {
            const testsText = item.tests.length
              ? item.tests.map((test) => test.name).join(", ")
              : "No tests assigned";
            const priceText = item.currentPrice
              ? `${item.currentPrice.currency} ${item.currentPrice.amount}`
              : "Not priced";
            const statusText = item.currentPrice ? "Active" : "Not Priced";
            return {
              id: item.id,
              cells: [
                <span key="p">
                  <strong>{item.name}</strong>
                  <small>{item.code}</small>
                </span>,
                testsText,
                priceText,
                <StatusBadge key="s" status={item.currentPrice ? "ACTIVE" : "NOT PRICED"} />,
                ...(canManage || canPrice
                  ? [
                      <button
                        key="a"
                        type="button"
                        disabled={busy}
                        onClick={() => setActivePackage(item)}
                      >
                        <Icon name="settings" className="btn-icon" />
                        <span>Manage tests &amp; price</span>
                      </button>,
                    ]
                  : []),
              ],
              filterValues: [
                `${item.name} ${item.code}`,
                testsText,
                priceText,
                statusText,
                ...(canManage || canPrice ? [""] : []),
              ],
              sortValues: [
                item.name,
                testsText,
                Number(item.currentPrice?.amount ?? -1),
                statusText,
                ...(canManage || canPrice ? [""] : []),
              ],
            };
          })}
          searchPlaceholder="Search packages by code, name, or test…"
          emptyMessage="No packages found."
        />
      </section>

      {activePackage && (
        <dialog open className="pricing-dialog">
          <h2>Manage {activePackage.name}</h2>
          <p>{activePackage.code}</p>
          {canManage && (
            <form
              className="form-stack"
              onSubmit={(event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const data = new FormData(form);
                void submit(
                  () =>
                    write("packages/" + activePackage.id + "/items", "POST", {
                      testId: data.get("testId"),
                    }),
                  form,
                );
              }}
            >
              <label>
                Add test to package
                <select name="testId" required>
                  {tests.map((test) => (
                    <option value={test.id} key={test.id}>
                      {test.name}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" disabled={busy || !tests.length}>
                Add test
              </button>
            </form>
          )}
          {canPrice && (
            <form
              className="form-stack"
              style={{ marginTop: 16 }}
              onSubmit={(event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const data = new FormData(form);
                void submit(
                  () =>
                    write("packages/" + activePackage.id + "/prices", "POST", {
                      amount: String(data.get("amount") ?? "").trim(),
                      currency: String(data.get("currency") ?? "").trim().toUpperCase(),
                      effectiveFrom: data.get("effectiveFrom"),
                    }),
                  form,
                );
              }}
            >
              <label>
                Price amount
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
                Effective from
                <input name="effectiveFrom" required type="datetime-local" />
              </label>
              <div className="actions">
                <button type="submit" disabled={busy}>
                  Add price
                </button>
                <button type="button" onClick={() => setActivePackage(null)}>
                  Close
                </button>
              </div>
            </form>
          )}
          {!canPrice && (
            <div className="actions" style={{ marginTop: 16 }}>
              <button type="button" onClick={() => setActivePackage(null)}>
                Close
              </button>
            </div>
          )}
        </dialog>
      )}
    </>
  );
}
