import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { listAudit } from "@/server/modules/access/service";
import { Pager } from "@/components/access/management";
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
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Action</th>
                <th>Actor</th>
                <th>Resource</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((a) => (
                <tr key={a.id}>
                  <td>{a.createdAt.toISOString()}</td>
                  <td>{a.action}</td>
                  <td>{a.actorUserId ?? "System"}</td>
                  <td>
                    {a.resourceType} {a.resourceId}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!data.items.length && <p>No audit events yet.</p>}
        <Pager pagination={data.pagination} />
      </section>
    </div>
  );
}
