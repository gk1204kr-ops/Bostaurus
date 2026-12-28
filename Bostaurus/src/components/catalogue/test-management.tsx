"use client";
import { StatusBadge } from "@/components/ui/status-badge";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/components/ui/data-table";
import { Icon } from "@/components/ui/icon";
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

  async function toggleActive(id: string, nextActive: boolean) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await write(`tests/${id}/active`, "PATCH", { isActive: nextActive });
      setMessage(nextActive ? "Test activated." : "Test deactivated.");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update test status.");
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
          title="Tests & Services"
          subtitle="Tests with Active status, an active Category, and a Published definition appear dynamically on the Public Website Services page and Mobile App."
          columns={[
            { key: "test", label: "Test / Service" },
            { key: "image", label: "Image", filter: "none" },
            { key: "category", label: "Category", filter: "select" },
            { key: "version", label: "Current version" },
            { key: "price", label: "Price" },
            { key: "website", label: "Website visibility", filter: "select", filterOptions: ["Live on Services", "Needs Publish", "Hidden"] },
            { key: "status", label: "Status", filter: "select", filterOptions: ["Active", "Inactive"] },
            ...(canManage ? [{ key: "actions", label: "Actions", filter: "none" as const }] : []),
          ] as DataTableColumn[]}
          rows={items.map((t): DataTableRow => {
            const ver = t.versions.find((v) => v.status === "PUBLISHED")?.versionNumber;
            const priceText = t.currentPrice
              ? `${t.currentPrice.currency} ${t.currentPrice.amount}`
              : "Not priced";
            const websiteState = !t.isActive
              ? "Hidden"
              : ver !== undefined
                ? "Live on Services"
                : "Needs Publish";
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
                ver !== undefined ? `v${ver} Published` : "Not published",
                priceText,
                <StatusBadge
                  key="w"
                  status={
                    websiteState === "Live on Services"
                      ? "PUBLISHED"
                      : websiteState === "Needs Publish"
                        ? "DRAFT"
                        : "INACTIVE"
                  }
                />,
                <StatusBadge key="s" status={t.isActive ? "ACTIVE" : "INACTIVE"} />,
                ...(canManage
                  ? [
                      <div key="a" className="table-actions">
                        <Link href={"/admin/catalogue/tests/" + t.id} className="action-pill">
                          <Icon name="edit" className="btn-icon" />
                          <span>Configure</span>
                        </Link>
                        <button
                          type="button"
                          className={t.isActive ? "btn-danger" : ""}
                          disabled={busy}
                          onClick={() => void toggleActive(t.id, !t.isActive)}
                        >
                          <Icon name="power" className="btn-icon" />
                          <span>{t.isActive ? "Deactivate" : "Activate"}</span>
                        </button>
                      </div>,
                    ]
                  : []),
              ],
              filterValues: [
                `${t.name} ${t.code}`,
                "",
                t.category.name,
                ver !== undefined ? `v${ver} Published` : "Not published",
                priceText,
                websiteState,
                t.isActive ? "Active" : "Inactive",
                ...(canManage ? [""] : []),
              ],
              sortValues: [
                t.name,
                "",
                t.category.name,
                ver ?? -1,
                Number(t.currentPrice?.amount ?? -1),
                websiteState,
                t.isActive ? "Active" : "Inactive",
                ...(canManage ? [""] : []),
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
