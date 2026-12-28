import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { listServiceAreas } from "@/server/modules/customer/service";
import { listZones } from "@/server/modules/access/service";
import { ServiceAreaManagement } from "@/components/access/service-area-management";
export default async function Page() {
  const actor = await requirePageAccess("SERVICEABILITY:VIEW");
  const db = getPrisma();
  const areas = await listServiceAreas(db, actor.id);
  const zones = actor.permissions.includes("ZONE:VIEW")
    ? (await listZones(db, actor.id, 1, 100)).items
    : [];
  return (
    <div className="page-container">
      <p className="eyebrow">ACCESS</p>
      <h1>Service areas</h1>
      <ServiceAreaManagement
        areas={areas}
        zones={zones}
        canManage={actor.permissions.includes("SERVICEABILITY:MANAGE")}
      />
    </div>
  );
}
