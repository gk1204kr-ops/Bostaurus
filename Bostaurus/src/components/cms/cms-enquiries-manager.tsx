"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { StatusBadge } from "@/components/ui/status-badge";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/components/ui/data-table";
import { extractApiErrorMessage } from "@/lib/form-validation";
import type { CmsEnquiryRecord } from "@/server/db/types";

export function CmsEnquiriesManager({
  items,
  pagination,
  params,
  canManage,
}: {
  items: CmsEnquiryRecord[];
  pagination: { page: number; pageSize: number; total: number };
  params: Record<string, string | undefined>;
  canManage: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();

  async function updateStatus(id: string, status: string, notes: string | null) {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch(`/api/v1/admin/cms/enquiries/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, notes }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(extractApiErrorMessage(body, "Unable to update enquiry status."));
      setMessage("✓ Enquiry status updated.");
      router.refresh();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Unable to update enquiry.");
    } finally {
      setBusy(false);
    }
  }

  const columns: DataTableColumn[] = [
    { key: "contact", label: "Contact" },
    { key: "source", label: "Source", filter: "select" },
    { key: "message", label: "Subject & Message" },
    { key: "received", label: "Received" },
    { key: "status", label: "Status", filter: "select", filterOptions: ["NEW", "IN_REVIEW", "RESOLVED"] },
    ...(canManage ? [{ key: "actions", label: "Actions", filter: "none" as const }] : []),
  ];

  const rows: DataTableRow[] = items.map((item) => {
    const sourceLabel = item.source.replaceAll("_", " ");
    const receivedLabel = new Date(item.createdAt).toLocaleString("en-IN");
    const cells = [
      <span key="c">
        <strong>{item.name}</strong>
        <small>{item.email}</small>
        {item.phone && <small>{item.phone}</small>}
      </span>,
      sourceLabel,
      <span key="m">
        {item.subject && <strong>{item.subject}</strong>}
        <small>{item.message}</small>
      </span>,
      receivedLabel,
      <StatusBadge key="s" status={item.status} />,
      ...(canManage
        ? [
            <div key="a" className="table-actions">
              <select
                aria-label={`Status for ${item.name}`}
                defaultValue={item.status}
                disabled={busy}
                onChange={(e) => void updateStatus(item.id, e.currentTarget.value, item.notes)}
              >
                <option value="NEW">NEW</option>
                <option value="IN_REVIEW">IN_REVIEW</option>
                <option value="RESOLVED">RESOLVED</option>
              </select>
            </div>,
          ]
        : []),
    ];
    const filterValues = [
      `${item.name} ${item.email} ${item.phone ?? ""}`,
      sourceLabel,
      `${item.subject ?? ""} ${item.message}`,
      receivedLabel,
      item.status,
      ...(canManage ? [""] : []),
    ];
    const sortValues = [
      item.name,
      sourceLabel,
      item.subject ?? item.message,
      new Date(item.createdAt).getTime(),
      item.status,
      ...(canManage ? [""] : []),
    ];
    return { id: item.id, cells, filterValues, sortValues };
  });

  return (
    <section className="overview-panel management-panel">
      {message && (
        <p className="cms-inline-success" role="status">
          {message}
        </p>
      )}
      <DataTable
        title="Enquiries Inbox"
        subtitle="Customer contact submissions and custom test quote requests from the public website."
        columns={columns}
        rows={rows}
        searchPlaceholder="Search enquiries by name, email, phone, or message…"
        emptyMessage="No enquiries match your filters."
        serverPagination={{ pathname: "/admin/cms/enquiries", ...pagination, params }}
      />
    </section>
  );
}
