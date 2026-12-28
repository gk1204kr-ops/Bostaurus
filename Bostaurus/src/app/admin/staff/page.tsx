import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { listRolesDetailed, listStaff, zoneSelect } from "@/server/modules/access/service";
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
  const canViewRoles =
    actor.roles.includes("SUPER_ADMIN") || actor.permissions.includes("ROLE:VIEW");
  const [data, zones, roles] = await Promise.all([
    listStaff(db, actor.id, page, pageSize),
    db.zone.findMany({ select: zoneSelect, orderBy: { name: "asc" } }),
    canViewRoles ? listRolesDetailed(db, actor.id) : Promise.resolve([]),
  ]);
  const isSuper = actor.roles.includes("SUPER_ADMIN");
  return (
    <div className="page-container">
      <p className="eyebrow">ACCESS &amp; RBAC GOVERNANCE</p>
      <h1>Staff, Custom Roles &amp; Permissions</h1>
      <p>
        Create staff identities, configure custom roles, assign zone access, reset passwords, and
        grant granular module or CMS permissions.
      </p>
      <StaffManagement
        {...data}
        zones={zones}
        roles={roles}
        actorId={actor.id}
        canManageRoles={isSuper || actor.permissions.includes("ROLE:MANAGE")}
        canResetPassword={isSuper || actor.permissions.includes("STAFF:PASSWORD_RESET")}
      />
    </div>
  );
}
