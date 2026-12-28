"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { StatusBadge } from "@/components/ui/status-badge";
import { uploadTestImage, validateCatalogueInput, writeCatalogue as write } from "./requests";
import { catalogueImageHelp, validateCatalogueImage } from "@/contracts/catalogue-image";

type Choice = { id: string; code: string; name: string };
type Parameter = Choice & {
  parameterDefinitionId: string;
  unit: string | null;
  resultType: string;
  isRequired: boolean;
  decimalPrecision: number | null;
  referenceMin: string | null;
  referenceMax: string | null;
  referenceText: string | null;
  displayOrder: number;
};
type Version = {
  id: string;
  versionNumber: number;
  status: string;
  description: string | null;
  sampleType: Choice;
  sampleQuantity: string | null;
  sampleQuantityUnit: string | null;
  sampleInstructions: string | null;
  customerInstructions: string | null;
  turnaroundHours: number | null;
  methodReference: string | null;
  parameters: Parameter[];
};
type Detail = {
  id: string;
  code: string;
  name: string;
  imageUrl: string | null;
  imagePublicId: string | null;
  isActive?: boolean;
  category: Choice;
  versions: Version[];
  currentPrice: { amount: string | null; currency: string } | null;
};

export function TestDetail({
  test: detail,
  sampleTypes,
  parameters,
  canManage = false,
  canPublish = false,
  canPrice = false,
}: {
  test: Detail;
  sampleTypes: Choice[];
  parameters: Choice[];
  canManage?: boolean;
  canPublish?: boolean;
  canPrice?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const router = useRouter();
  const hasPublished = detail.versions.some((v) => v.status === "PUBLISHED");
  const isLiveOnWebsite = (detail.isActive ?? true) && hasPublished;
  async function act(work: () => Promise<unknown>) {
    setBusy(true);
    setMessage("");
    try {
      await work();
      setMessage("Saved.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to save.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page-container">
      <p className="eyebrow">CATALOGUE / TEST</p>
      <h1>{detail.name}</h1>
      <p>
        {detail.code} · {detail.category.name} ·{" "}
        <StatusBadge status={isLiveOnWebsite ? "PUBLISHED" : "DRAFT"} />{" "}
        <small>
          {isLiveOnWebsite
            ? "(Visible dynamically on Public Website Services & Mobile App)"
            : "(Activate test and publish a definition version to display on Website Services)"}
        </small>
      </p>
      {canManage && typeof detail.isActive === "boolean" && (
        <div className="actions" style={{ marginBottom: 14 }}>
          <button
            type="button"
            className={detail.isActive ? "btn-danger" : "btn-primary"}
            disabled={busy}
            onClick={() =>
              void act(() =>
                write(`tests/${detail.id}/active`, "PATCH", { isActive: !detail.isActive }),
              )
            }
          >
            {detail.isActive ? "Deactivate test" : "Activate test"}
          </button>
        </div>
      )}
      <section className="overview-panel catalogue-detail-hero">
        {detail.imageUrl ? (
          <Image src={detail.imageUrl} alt={detail.name} width={560} height={300} unoptimized />
        ) : (
          <div className="catalogue-image-empty">
            🧪<span>Add a test image</span>
          </div>
        )}
        <div>
          <h2>Customer presentation</h2>
          <p>The name and image appear on customer test cards and test details.</p>
          {canManage && (
            <form
              className="form-stack"
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                const file = data.get("image");
                void act(async () => {
                  validateCatalogueInput(`tests/${detail.id}`, {
                    code: detail.code,
                    name: data.get("name"),
                    categoryId: detail.category.id,
                  });
                  const image =
                    file instanceof File && file.size
                      ? await uploadTestImage(file)
                      : { imageUrl: detail.imageUrl, imagePublicId: detail.imagePublicId };
                  return write(`tests/${detail.id}`, "PATCH", {
                    code: detail.code,
                    name: data.get("name"),
                    categoryId: detail.category.id,
                    ...image,
                  });
                });
              }}
            >
              <fieldset disabled={busy}>
                <label>
                  Display name
                  <input name="name" required maxLength={160} defaultValue={detail.name} />
                </label>
                <label>
                  Replace image
                  <input
                    name="image"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => {
                      const chosen = event.currentTarget.files?.[0];
                      if (!chosen) return;
                      try {
                        validateCatalogueImage(chosen);
                        setMessage("");
                      } catch (error) {
                        setMessage(
                          error instanceof Error ? error.message : "Invalid image selected.",
                        );
                        event.currentTarget.value = "";
                      }
                    }}
                  />
                  <small>{catalogueImageHelp}</small>
                </label>
                <button>Save presentation</button>
              </fieldset>
            </form>
          )}
        </div>
      </section>
      {canManage && (
        <section className="overview-panel management-panel">
          <h2>Create next test definition</h2>
          <p>
            One version connects the sample requirement, method, customer instructions, and result
            parameters.
          </p>
          <form
            className="form-stack"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const sampleQuantity = String(data.get("sampleQuantity") ?? "").trim() || null;
              const sampleQuantityUnit = String(data.get("sampleQuantityUnit") ?? "").trim() || null;
              if (sampleQuantity && !sampleQuantityUnit) {
                setMessage("Quantity unit is required when sample quantity is specified.");
                return;
              }
              void act(() =>
                write(`tests/${detail.id}/versions`, "POST", {
                  sampleTypeId: data.get("sampleTypeId"),
                  description: String(data.get("description") ?? "").trim() || null,
                  sampleQuantity,
                  sampleQuantityUnit,
                  sampleInstructions: String(data.get("sampleInstructions") ?? "").trim() || null,
                  customerInstructions:
                    String(data.get("customerInstructions") ?? "").trim() || null,
                  turnaroundHours: data.get("turnaroundHours")
                    ? Number(data.get("turnaroundHours"))
                    : null,
                  methodReference: String(data.get("methodReference") ?? "").trim() || null,
                }),
              );
            }}
          >
            <fieldset disabled={busy}>
              <label>
                Description
                <textarea name="description" maxLength={2000} />
              </label>
              <label>
                Sample type (required)
                <select name="sampleTypeId" required defaultValue="">
                  <option value="" disabled>
                    Select a sample type
                  </option>
                  {sampleTypes.map((item) => (
                    <option value={item.id} key={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Sample quantity
                <input
                  name="sampleQuantity"
                  inputMode="decimal"
                  pattern={"[0-9]{1,9}(\\.[0-9]{1,3})?"}
                  title="Enter a positive quantity, with up to 3 decimal places."
                />
              </label>
              <label>
                Quantity unit
                <input name="sampleQuantityUnit" maxLength={40} />
              </label>
              <label>
                Laboratory sample instructions
                <textarea name="sampleInstructions" maxLength={2000} />
              </label>
              <label>
                Customer preparation instructions
                <textarea name="customerInstructions" maxLength={2000} />
              </label>
              <label>
                Method / standard reference
                <input name="methodReference" maxLength={300} />
              </label>
              <label>
                Turnaround hours
                <input name="turnaroundHours" type="number" min="1" max="8760" step="1" />
              </label>
              <button disabled={!sampleTypes.length}>Create draft definition</button>
            </fieldset>
          </form>
        </section>
      )}
      <p role="status">{message}</p>
      {detail.versions.map((version) => (
        <section className="overview-panel management-panel" key={version.id}>
          <h2>
            Version {version.versionNumber} · <StatusBadge status={version.status} />
          </h2>
          <dl>
            <dt>Sample type</dt>
            <dd>{version.sampleType.name}</dd>
            <dt>Quantity</dt>
            <dd>
              {version.sampleQuantity
                ? `${version.sampleQuantity} ${version.sampleQuantityUnit ?? ""}`
                : "Not specified"}
            </dd>
            <dt>Turnaround</dt>
            <dd>
              {version.turnaroundHours ? `${version.turnaroundHours} hours` : "Not specified"}
            </dd>
            <dt>Customer preparation</dt>
            <dd>{version.customerInstructions || "Not specified"}</dd>
            <dt>Laboratory handling</dt>
            <dd>{version.sampleInstructions || "Not specified"}</dd>
            <dt>Method reference</dt>
            <dd>{version.methodReference || "Not specified"}</dd>
          </dl>
          {version.description && <p>{version.description}</p>}
          <h3>Result parameters</h3>
          {!version.parameters.length && <p>No result parameters assigned yet.</p>}
          <div className="parameter-grid">
            {version.parameters.map((parameter) => (
              <article key={parameter.code}>
                <strong>{parameter.name}</strong>
                <span>
                  {parameter.resultType}
                  {parameter.unit ? ` · ${parameter.unit}` : ""}
                </span>
                <small>
                  {parameter.referenceMin || parameter.referenceMax
                    ? `Reference ${parameter.referenceMin ?? "—"} to ${parameter.referenceMax ?? "—"}`
                    : parameter.referenceText || "No reference range"}
                </small>
                <small>{parameter.isRequired ? "Required" : "Optional"}</small>
                {version.status === "DRAFT" && canManage && (
                  <button
                    type="button"
                    className="btn-danger"
                    disabled={busy}
                    onClick={() =>
                      void act(() =>
                        write(`test-versions/${version.id}/parameters/${parameter.id}`, "DELETE"),
                      )
                    }
                  >
                    Remove
                  </button>
                )}
              </article>
            ))}
          </div>
          {version.status === "DRAFT" && canManage && editingDraftId === version.id && (
            <form
              className="form-stack parameter-form"
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                const sampleQuantity = String(data.get("sampleQuantity") ?? "").trim() || null;
                const sampleQuantityUnit =
                  String(data.get("sampleQuantityUnit") ?? "").trim() || null;
                if (sampleQuantity && !sampleQuantityUnit) {
                  setMessage("Quantity unit is required when sample quantity is specified.");
                  return;
                }
                void act(async () => {
                  await write(`test-versions/${version.id}`, "PATCH", {
                    sampleTypeId: data.get("sampleTypeId"),
                    description: String(data.get("description") ?? "").trim() || null,
                    sampleQuantity,
                    sampleQuantityUnit,
                    sampleInstructions:
                      String(data.get("sampleInstructions") ?? "").trim() || null,
                    customerInstructions:
                      String(data.get("customerInstructions") ?? "").trim() || null,
                    turnaroundHours: data.get("turnaroundHours")
                      ? Number(data.get("turnaroundHours"))
                      : null,
                    methodReference: String(data.get("methodReference") ?? "").trim() || null,
                  });
                  setEditingDraftId(null);
                });
              }}
            >
              <h3>Edit draft definition v{version.versionNumber}</h3>
              <fieldset disabled={busy}>
                <label>
                  Description
                  <textarea
                    name="description"
                    maxLength={2000}
                    defaultValue={version.description ?? ""}
                  />
                </label>
                <label>
                  Sample type (required)
                  <select name="sampleTypeId" required defaultValue={version.sampleType.id}>
                    {sampleTypes.map((item) => (
                      <option value={item.id} key={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Sample quantity
                  <input
                    name="sampleQuantity"
                    inputMode="decimal"
                    pattern={"[0-9]{1,9}(\\.[0-9]{1,3})?"}
                    defaultValue={version.sampleQuantity ?? ""}
                  />
                </label>
                <label>
                  Quantity unit
                  <input
                    name="sampleQuantityUnit"
                    maxLength={40}
                    defaultValue={version.sampleQuantityUnit ?? ""}
                  />
                </label>
                <label>
                  Laboratory sample instructions
                  <textarea
                    name="sampleInstructions"
                    maxLength={2000}
                    defaultValue={version.sampleInstructions ?? ""}
                  />
                </label>
                <label>
                  Customer preparation instructions
                  <textarea
                    name="customerInstructions"
                    maxLength={2000}
                    defaultValue={version.customerInstructions ?? ""}
                  />
                </label>
                <label>
                  Method / standard reference
                  <input
                    name="methodReference"
                    maxLength={300}
                    defaultValue={version.methodReference ?? ""}
                  />
                </label>
                <label>
                  Turnaround hours
                  <input
                    name="turnaroundHours"
                    type="number"
                    min="1"
                    max="8760"
                    step="1"
                    defaultValue={version.turnaroundHours ?? ""}
                  />
                </label>
                <div className="actions">
                  <button type="submit">Save draft changes</button>
                  <button type="button" onClick={() => setEditingDraftId(null)}>
                    Cancel
                  </button>
                </div>
              </fieldset>
            </form>
          )}
          {version.status === "DRAFT" && canManage && (
            <form
              className="form-stack parameter-form"
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                void act(() =>
                  write(`test-versions/${version.id}/parameters`, "POST", {
                    parameterDefinitionId: data.get("parameterDefinitionId"),
                    displayOrder: Number(data.get("displayOrder") || 0),
                    unit: data.get("unit") || null,
                    isRequired: data.get("isRequired") === "on",
                    decimalPrecision: data.get("decimalPrecision")
                      ? Number(data.get("decimalPrecision"))
                      : null,
                    referenceMin: data.get("referenceMin") || null,
                    referenceMax: data.get("referenceMax") || null,
                    referenceText: data.get("referenceText") || null,
                  }),
                );
              }}
            >
              <h3>Assign parameter to this definition</h3>
              <fieldset disabled={busy}>
                <label>
                  Parameter (required)
                  <select name="parameterDefinitionId" required defaultValue="">
                    <option value="" disabled>
                      Select a parameter
                    </option>
                    {parameters.map((item) => (
                      <option value={item.id} key={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Display order
                  <input
                    name="displayOrder"
                    type="number"
                    min="0"
                    max="100000"
                    step="1"
                    defaultValue="0"
                  />
                </label>
                <label>
                  Unit override
                  <input name="unit" maxLength={40} />
                </label>
                <label>
                  Decimal precision
                  <input name="decimalPrecision" type="number" min="0" max="6" step="1" />
                </label>
                <label>
                  Reference minimum
                  <input
                    name="referenceMin"
                    inputMode="decimal"
                    pattern="-?[0-9]{1,10}(\.[0-9]{1,4})?"
                    title="Enter a valid number (up to 4 decimal places)."
                  />
                </label>
                <label>
                  Reference maximum
                  <input
                    name="referenceMax"
                    inputMode="decimal"
                    pattern="-?[0-9]{1,10}(\.[0-9]{1,4})?"
                    title="Enter a valid number (up to 4 decimal places)."
                  />
                </label>
                <label>
                  Text / qualitative reference
                  <input name="referenceText" maxLength={500} />
                </label>
                <label className="checkbox-row">
                  <input name="isRequired" type="checkbox" defaultChecked /> Required result
                </label>
                <button disabled={!parameters.length}>Assign parameter</button>
              </fieldset>
            </form>
          )}
          <div className="actions">
            {version.status === "DRAFT" && canManage && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  setEditingDraftId((prev) => (prev === version.id ? null : version.id))
                }
              >
                {editingDraftId === version.id ? "Close draft editor" : "Edit draft definition"}
              </button>
            )}
            {version.status === "DRAFT" && canPublish && (
              <button
                disabled={busy}
                onClick={() => void act(() => write(`test-versions/${version.id}/publish`, "POST"))}
              >
                Publish definition
              </button>
            )}
            {version.status === "PUBLISHED" && canPublish && (
              <button
                disabled={busy}
                onClick={() => void act(() => write(`test-versions/${version.id}/retire`, "POST"))}
              >
                Retire definition
              </button>
            )}
          </div>
        </section>
      ))}
      <section className="overview-panel management-panel">
        <h2>Current price</h2>
        <p>
          {detail.currentPrice
            ? `${detail.currentPrice.currency} ${detail.currentPrice.amount}`
            : "No current price"}
        </p>
        {canPrice && (
          <p>
            <a href="/admin/catalogue/pricing">
              Manage effective dates and price history in Pricing
            </a>
          </p>
        )}
      </section>
    </div>
  );
}
