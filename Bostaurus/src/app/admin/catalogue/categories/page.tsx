import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { listCategories } from "@/server/modules/catalogue/service";
import { ReferenceManagement } from "@/components/catalogue/management";
export default async function Page() {
  const actor = await requirePageAccess("CATALOGUE:VIEW");
  const items = await listCategories(getPrisma(), actor.id, {});
  return (
    <div className="page-container">
      <p className="eyebrow">CATALOGUE</p>
      <h1>Categories</h1>
      <ReferenceManagement
        kind="categories"
        items={items}
        canManage={actor.permissions.includes("CATALOGUE:CREATE")}
      />
    </div>
  );
}
