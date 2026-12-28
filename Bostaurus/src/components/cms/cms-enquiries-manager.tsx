"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { StatusBadge } from "@/components/ui/status-badge";
import { PaginationNav } from "@/components/operations/pagination-nav";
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
      if (!res.ok) throw new Error("Unable to update enquiry status.");
      setMessage("Enquiry updated.");
      router.refresh();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Unable to update enquiry.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="overview-panel management-panel">
      <div className="table-toolbar">
        <h2>Enquiries Inbox</h2>
        <form className="actions">
          <input
            type="search"
            name="search"
            defaultValue={params.search ?? ""}
            placeholder="Name, email, or message…"
          />
          <select name="status" defaultValue={params.status ?? ""}>
            <option value="">All statuses</option>
            <option value="NEW">New</option>
            <option value="IN_REVIEW">In review</option>
            <option value="RESOLVED">Resolved</option>
          </select>
          <button type="submit">Filter</button>
        </form>
      </div>
      {message && <p role="status">{message}</p>}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Contact</th>
              <th>Source</th>
              <th>Subject &amp; Message</th>
              <th>Received</th>
              <th>Status</th>
              {canManage && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>
                  <strong>{item.name}</strong>
                  <small>{item.email}</small>
                  {item.phone && <small>{item.phone}</small>}
                </td>
                <td>{item.source.replaceAll("_", " ")}</td>
                <td>
                  {item.subject && <strong>{item.subject}</strong>}
                  <small>{item.message}</small>
                </td>
                <td>{new Date(item.createdAt).toLocaleString("en-IN")}</td>
                <td>
                  <StatusBadge status={item.status} />
                </td>
                {canManage && (
                  <td>
                    <div className="table-actions">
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
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!items.length && <p>No enquiries submitted yet.</p>}
      <PaginationNav pathname="/admin/cms/enquiries" {...pagination} params={params} />
    </section>
  );
}
