"use client";

import { type FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { StatusBadge } from "@/components/ui/status-badge";
import { ClientPagination, paginateSlice } from "@/components/ui/client-pagination";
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
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [activePackage, setActivePackage] = useState<Package | null>(null);
  const router = useRouter();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? packages.filter((p) =>
          `${p.code} ${p.name} ${p.tests.map((t) => t.name).join(" ")}`.toLowerCase().includes(q),
        )
      : packages;
  }, [packages, search]);

  const paged = paginateSlice(filtered, page, 10);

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
        <div className="table-toolbar">
          <h2>Packages</h2>
          <label>
            Search packages
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Code, name, or test…"
            />
          </label>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Package</th>
                <th>Included Tests</th>
                <th>Current Price</th>
                <th>Status</th>
                {(canManage || canPrice) && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {paged.rows.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.name}</strong>
                    <small>{item.code}</small>
                  </td>
                  <td>
                    {item.tests.length
                      ? item.tests.map((test) => test.name).join(", ")
                      : "No tests assigned"}
                  </td>
                  <td>
                    {item.currentPrice
                      ? `${item.currentPrice.currency} ${item.currentPrice.amount}`
                      : "Not priced"}
                  </td>
                  <td>
                    <StatusBadge status={item.currentPrice ? "ACTIVE" : "NOT PRICED"} />
                  </td>
                  {(canManage || canPrice) && (
                    <td>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setActivePackage(item)}
                      >
                        Manage tests &amp; price
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!filtered.length && <p>No packages found.</p>}
        <ClientPagination
          page={paged.page}
          pageSize={paged.pageSize}
          total={paged.total}
          onPageChange={setPage}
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
                      amount: data.get("amount"),
                      currency: data.get("currency"),
                      effectiveFrom: data.get("effectiveFrom"),
                    }),
                  form,
                );
              }}
            >
              <label>
                Price amount
                <input name="amount" required inputMode="decimal" placeholder="0.00" />
              </label>
              <label>
                Currency
                <input name="currency" required defaultValue="INR" maxLength={3} />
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
