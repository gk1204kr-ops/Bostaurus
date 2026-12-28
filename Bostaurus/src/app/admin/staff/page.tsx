import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { listStaff, zoneSelect } from "@/server/modules/access/service";
import { StaffManagement } from "@/components/access/management";
import { parseInput } from "@/server/api/validation";
import { pageSchema } from "@/server/modules/access/schemas";
export default async function StaffPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requirePageAccess("STAFF:VIEW");
  const { page, pageSize } = parseInput(pageSchema, await searchParams);
  const db = getPrisma();
  const data = await listStaff(db, actor.id, page, pageSize);
  const zones = await db.zone.findMany({ select: zoneSelect, orderBy: { name: "asc" } });
  return (
    <div className="page-container">
      <p className="eyebrow">ACCESS</p>
      <h1>Staff</h1>
      <p>Manage staff identities, roles and operational scope.</p>
      <StaffManagement {...data} zones={zones} actorId={actor.id} />
    </div>
  );
}
