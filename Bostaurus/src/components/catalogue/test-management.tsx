"use client";
import { StatusBadge } from "@/components/ui/status-badge";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/components/ui/data-table";
import { type FormEvent, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { catalogueImageHelp, validateCatalogueImage } from "@/contracts/catalogue-image";
import { uploadTestImage, validateCatalogueInput, writeCatalogue as write } from "./requests";

type Choice = { id?: string; code: string; name: string };
type TestRow = {
  id: string;
  code: string;
  name: string;
  imageUrl: string | null;
  isActive: boolean;
  category: Choice;
  versions: { id: string; versionNumber: number; status: string }[];
  currentPrice: { amount: string | null; currency: string } | null;
};

export function TestManagement({
  items,
  categories,
  canManage = false,
}: {
  items: TestRow[];
  categories: Choice[];
  canManage?: boolean;
}) {
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const d = new FormData(form);
      const input = {
        code: d.get("code"),
        name: d.get("name"),
        categoryId: d.get("categoryId"),
      };
      validateCatalogueInput("tests", input);
      const image = d.get("image");
      const uploaded = image instanceof File && image.size ? await uploadTestImage(image) : null;
      await write("tests", "POST", {
        ...input,
        imageUrl: uploaded?.imageUrl ?? null,
        imagePublicId: uploaded?.imagePublicId ?? null,
      });
      form.reset();
      setMessage(
        "Test created. Open it below to add the sample type, parameters, and price before publishing.",
      );
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {canManage && (
        <section className="overview-panel management-panel">
          <h2>Create test</h2>
          <p>Code, name, and category are required. The image is optional.</p>
          <form className="form-stack" onSubmit={submit}>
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
                Category (required)
                <select name="categoryId" required defaultValue="">
                  <option value="" disabled>
                    Select a category
                  </option>
                  {categories.map((c) => (
                    <option value={c.id} key={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Test image
                <input
                  name="image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  aria-describedby="test-image-help"
                  onChange={(event) => {
                    const input = event.currentTarget;
                    input.setCustomValidity("");
                    setError("");
                    const file = input.files?.[0];
                    if (file)
                      try {
                        validateCatalogueImage(file);
                      } catch (error) {
                        const msg =
                          error instanceof Error ? error.message : "Choose a valid image.";
                        input.setCustomValidity(msg);
                        setError(msg);
                      }
                  }}
                />
                <small id="test-image-help">{catalogueImageHelp}</small>
              </label>
              {!categories.length && <p>Create an active category before adding a test.</p>}
              <button type="submit" disabled={!categories.length}>
                {busy ? "Creating test…" : "Create test"}
              </button>
            </fieldset>
          </form>
          {error && <p role="alert">{error}</p>}
          {message && <p role="status">{message}</p>}
        </section>
      )}
      <section className="overview-panel management-panel">
        <DataTable
          title="Tests"
          subtitle="Filter by test name, code, category, version, price, or active status."
          columns={[
            { key: "test", label: "Test" },
            { key: "image", label: "Image", filter: "none" },
            { key: "category", label: "Category", filter: "select" },
            { key: "version", label: "Current version" },
            { key: "price", label: "Price" },
            { key: "status", label: "Status", filter: "select", filterOptions: ["Active", "Inactive"] },
          ] as DataTableColumn[]}
          rows={items.map((t): DataTableRow => {
            const ver = t.versions.find((v) => v.status === "PUBLISHED")?.versionNumber;
            const priceText = t.currentPrice
              ? `${t.currentPrice.currency} ${t.currentPrice.amount}`
              : "Not priced";
            return {
              id: t.id,
              cells: [
                <span key="t">
                  <Link href={"/admin/catalogue/tests/" + t.id}>{t.name}</Link>
                  <small>{t.code}</small>
                </span>,
                t.imageUrl ? (
                  <Image
                    key="img"
                    className="catalogue-thumb"
                    src={t.imageUrl}
                    alt=""
                    width={56}
                    height={56}
                    unoptimized
                  />
                ) : (
                  <span key="img" className="catalogue-thumb-placeholder" aria-label="No image">
                    No image
                  </span>
                ),
                t.category.name,
                ver !== undefined ? String(ver) : "Not published",
                priceText,
                <StatusBadge key="s" status={t.isActive ? "ACTIVE" : "INACTIVE"} />,
              ],
              filterValues: [
                `${t.name} ${t.code}`,
                "",
                t.category.name,
                ver !== undefined ? String(ver) : "Not published",
                priceText,
                t.isActive ? "Active" : "Inactive",
              ],
              sortValues: [
                t.name,
                "",
                t.category.name,
                ver ?? -1,
                Number(t.currentPrice?.amount ?? -1),
                t.isActive ? "Active" : "Inactive",
              ],
            };
          })}
          searchPlaceholder="Search tests by code, name, or category…"
          emptyMessage="No matching tests found."
        />
      </section>
    </>
  );
}
