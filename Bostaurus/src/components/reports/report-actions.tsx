"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { extractApiErrorMessage } from "@/lib/form-validation";

async function action(path: string, body?: object) {
  const response = await fetch(path, {
    method: "POST",
    credentials: "same-origin",
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = (await response.json()) as unknown;
  if (!response.ok) throw new Error(extractApiErrorMessage(payload, "Report action failed"));
}

export function GenerateReportButton({ sampleId }: { sampleId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  async function generate() {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      await action("/api/v1/admin/reports/generate", { sampleId });
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Report generation failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <button type="button" disabled={busy} onClick={generate}>
        {busy ? "Generating…" : "Generate report"}
      </button>
      {message && <p role="alert">{message}</p>}
    </div>
  );
}

export function ReportWorkflowActions({
  reportId,
  status,
  canVerify,
  canPublish,
  canAmend,
  hasPublishedVersion,
}: {
  reportId: string;
  status: string;
  canVerify: boolean;
  canPublish: boolean;
  canAmend: boolean;
  hasPublishedVersion: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  async function run(path: string, body?: object) {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      await action(path, body);
      setReason("");
      setMessage("Report updated.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Report action failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="management-panel">
      <h2>Workflow actions</h2>
      <div className="actions">
        {status === "AWAITING_VERIFICATION" && canVerify && (
          <button
            type="button"
            disabled={busy}
            onClick={() => run(`/api/v1/admin/reports/${reportId}/verify`)}
          >
            Verify version
          </button>
        )}
        {status === "VERIFIED" && canPublish && (
          <button
            type="button"
            disabled={busy}
            onClick={() => run(`/api/v1/admin/reports/${reportId}/publish`)}
          >
            Publish version
          </button>
        )}
      </div>
      {hasPublishedVersion && status === "PUBLISHED" && canAmend && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void run(`/api/v1/admin/reports/${reportId}/amend`, { reason });
          }}
        >
          <label htmlFor="amendment-reason">Amendment reason</label>
          <textarea
            id="amendment-reason"
            value={reason}
            minLength={5}
            maxLength={500}
            required
            onChange={(event) => setReason(event.target.value)}
          />
          <button type="submit" disabled={busy || reason.trim().length < 5}>
            Create amended version
          </button>
        </form>
      )}
      {message && <p role={message === "Report updated." ? "status" : "alert"}>{message}</p>}
    </section>
  );
}
