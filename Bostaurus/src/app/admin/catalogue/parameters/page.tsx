import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { listParameters } from "@/server/modules/catalogue/service";
import { ReferenceManagement } from "@/components/catalogue/management";
export default async function Page() {
  const actor = await requirePageAccess("CATALOGUE:VIEW");
  const items = await listParameters(getPrisma(), actor.id, {});
  return (
    <div className="page-container">
      <p className="eyebrow">CATALOGUE</p>
      <h1>Parameters</h1>
      <ReferenceManagement
        kind="parameters"
        parameter
        items={items}
        canManage={actor.permissions.includes("CATALOGUE:CREATE")}
      />
    </div>
  );
}
