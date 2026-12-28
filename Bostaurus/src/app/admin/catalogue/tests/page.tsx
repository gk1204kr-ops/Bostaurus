import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { listCategories, listTests } from "@/server/modules/catalogue/service";
import { TestManagement } from "@/components/catalogue/test-management";
export default async function Page() {
  const actor = await requirePageAccess("CATALOGUE:VIEW");
  const db = getPrisma();
  const [items, categories] = await Promise.all([
    listTests(db, actor.id, {}),
    listCategories(db, actor.id, { active: "true" }),
  ]);
  return (
    <div className="page-container">
      <p className="eyebrow">CATALOGUE</p>
      <h1>Tests</h1>
      <TestManagement
        items={items}
        categories={categories}
        canManage={actor.permissions.includes("CATALOGUE:CREATE")}
      />
    </div>
  );
}
