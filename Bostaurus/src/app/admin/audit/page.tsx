import { requirePageAccess } from "@/server/auth/http";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/components/ui/data-table";
import { getPrisma } from "@/server/db/prisma";
import { listAudit } from "@/server/modules/access/service";
import { parseInput } from "@/server/api/validation";
import { pageSchema } from "@/server/modules/access/schemas";
export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requirePageAccess("AUDIT:VIEW");
  const { page, pageSize } = parseInput(pageSchema, await searchParams);
  const data = await listAudit(getPrisma(), actor.id, page, pageSize);
  return (
    <div className="page-container">
      <p className="eyebrow">ACCOUNTABILITY</p>
      <h1>Audit history</h1>
      <p>Read-only history of staff access and configuration changes. Times are UTC.</p>
      <section className="overview-panel management-panel">
        <DataTable
          columns={[
            { key: "time", label: "Time" },
            { key: "action", label: "Action", filter: "select" },
            { key: "actor", label: "Actor" },
            { key: "resource", label: "Resource" },
          ] as DataTableColumn[]}
          rows={data.items.map((a): DataTableRow => {
            const timeText = a.createdAt.toISOString();
            const actorText = a.actorUserId ?? "System";
            const resourceText = `${a.resourceType} ${a.resourceId}`;
            return {
              id: a.id,
              cells: [timeText, a.action, actorText, resourceText],
              filterValues: [timeText, a.action, actorText, resourceText],
              sortValues: [a.createdAt.getTime(), a.action, actorText, resourceText],
            };
          })}
          searchPlaceholder="Filter audit logs by action, actor, or resource…"
          emptyMessage="No audit events yet."
          serverPagination={{ pathname: "/admin/audit", ...data.pagination }}
        />
      </section>
    </div>
  );
}
