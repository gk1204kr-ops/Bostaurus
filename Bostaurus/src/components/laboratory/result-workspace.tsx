"use client";

import { extractApiErrorMessage } from "@/lib/form-validation";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Parameter = {
  id: string;
  name: string;
  code: string;
  resultType: "NUMERIC" | "TEXT" | "BOOLEAN" | "QUALITATIVE";
  unit: string | null;
  isRequired: boolean;
  decimalPrecision: number | null;
  referenceMin: string | null;
  referenceMax: string | null;
  referenceText: string | null;
  value: {
    numericValue: string | null;
    numericQualifier: "LESS_THAN" | "GREATER_THAN" | null;
    textValue: string | null;
    booleanValue: boolean | null;
    qualitativeValue: string | null;
  } | null;
};

type Props = {
  id: string;
  status: string;
  parameters: Parameter[];
  canStart: boolean;
  canEdit: boolean;
  canSubmit: boolean;
  canReview: boolean;
};

function reference(parameter: Parameter) {
  if (parameter.referenceText) return parameter.referenceText;
  if (parameter.referenceMin && parameter.referenceMax)
    return `${parameter.referenceMin} – ${parameter.referenceMax}`;
  if (parameter.referenceMin) return `≥ ${parameter.referenceMin}`;
  if (parameter.referenceMax) return `≤ ${parameter.referenceMax}`;
  return "Not specified";
}

export function ResultWorkspace(props: Props) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function action(path: string, method: "POST" | "PUT", body?: object) {
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(`/api/v1/lab-tests/${encodeURIComponent(props.id)}${path}`, {
        method,
        headers: body ? { "content-type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const payload = (await response.json()) as unknown;
      if (!response.ok) throw new Error(extractApiErrorMessage(payload, "Laboratory action failed"));
      setMessage("Laboratory record updated.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Laboratory action failed");
    } finally {
      setSaving(false);
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parameters: Array<{
      parameterId: string;
      numericValue?: string;
      numericQualifier?: string;
      textValue?: string;
      booleanValue?: boolean;
      qualitativeValue?: string;
    }> = [];
    for (const parameter of props.parameters) {
      const raw = form.get(`value:${parameter.id}`);
      if (raw === null || String(raw).trim() === "") continue;
      const common = { parameterId: parameter.id };
      if (parameter.resultType === "NUMERIC") {
        const qualifier = String(form.get(`qualifier:${parameter.id}`) ?? "");
        parameters.push({
          ...common,
          numericValue: String(raw),
          ...(qualifier ? { numericQualifier: qualifier } : {}),
        });
      } else if (parameter.resultType === "BOOLEAN") {
        parameters.push({ ...common, booleanValue: String(raw) === "true" });
      } else if (parameter.resultType === "TEXT") {
        parameters.push({ ...common, textValue: String(raw) });
      } else {
        parameters.push({ ...common, qualitativeValue: String(raw) });
      }
    }
    if (!parameters.length && props.parameters.some((parameter) => parameter.isRequired)) {
      setMessage("Enter at least one result before saving.");
      return;
    }
    void action("/results", "PUT", { parameters });
  }

  const editable = props.canEdit && ["IN_PROGRESS", "RESULTS_ENTERED"].includes(props.status);
  return (
    <section className="management-panel">
      <div className="page-title">
        <div>
          <h2>Structured results</h2>
          <p>Values use the parameter definitions frozen when this booking was made.</p>
        </div>
        {props.canStart && props.status === "QUEUED" && (
          <button disabled={saving} onClick={() => void action("/start", "POST")}>
            Start testing
          </button>
        )}
      </div>
      <form className="form-stack" onSubmit={save}>
        {props.parameters.map((parameter) => (
          <fieldset key={parameter.id} disabled={!editable || saving}>
            <legend>
              {parameter.name} <small>({parameter.code})</small>
            </legend>
            <p>
              {parameter.resultType} · {parameter.unit ?? "No unit"} · Reference:{" "}
              {reference(parameter)}
              {parameter.isRequired ? " · Required" : " · Optional"}
            </p>
            {parameter.resultType === "NUMERIC" && (
              <div className="actions">
                <label>
                  Qualifier
                  <select
                    name={`qualifier:${parameter.id}`}
                    defaultValue={parameter.value?.numericQualifier ?? ""}
                  >
                    <option value="">Exact</option>
                    <option value="LESS_THAN">Less than</option>
                    <option value="GREATER_THAN">Greater than</option>
                  </select>
                </label>
                <label>
                  Value {parameter.unit ? `(${parameter.unit})` : ""}
                  <input
                    name={`value:${parameter.id}`}
                    type="number"
                    required={parameter.isRequired}
                    step={
                      parameter.decimalPrecision === null
                        ? "any"
                        : 10 ** -parameter.decimalPrecision
                    }
                    defaultValue={parameter.value?.numericValue ?? ""}
                  />
                </label>
              </div>
            )}
            {parameter.resultType === "BOOLEAN" && (
              <label>
                Value
                <select
                  name={`value:${parameter.id}`}
                  required={parameter.isRequired}
                  defaultValue={
                    parameter.value?.booleanValue === null ||
                    parameter.value?.booleanValue === undefined
                      ? ""
                      : String(parameter.value.booleanValue)
                  }
                >
                  <option value="">Select</option>
                  <option value="true">True</option>
                  <option value="false">False</option>
                </select>
              </label>
            )}
            {parameter.resultType === "TEXT" && (
              <label>
                Value
                <textarea
                  name={`value:${parameter.id}`}
                  required={parameter.isRequired}
                  defaultValue={parameter.value?.textValue ?? ""}
                  maxLength={2000}
                />
              </label>
            )}
            {parameter.resultType === "QUALITATIVE" && (
              <label>
                Value
                <input
                  name={`value:${parameter.id}`}
                  required={parameter.isRequired}
                  defaultValue={parameter.value?.qualitativeValue ?? ""}
                  maxLength={120}
                />
              </label>
            )}
          </fieldset>
        ))}
        {editable && <button disabled={saving}>Save results</button>}
      </form>
      <div className="actions">
        {props.canSubmit && props.status === "RESULTS_ENTERED" && (
          <button disabled={saving} onClick={() => void action("/submit", "POST")}>
            Submit for review
          </button>
        )}
        {props.canReview && props.status === "SUBMITTED_FOR_REVIEW" && (
          <button disabled={saving} onClick={() => void action("/complete", "POST")}>
            Complete results
          </button>
        )}
      </div>
      {message && <p role="status">{message}</p>}
    </section>
  );
}
