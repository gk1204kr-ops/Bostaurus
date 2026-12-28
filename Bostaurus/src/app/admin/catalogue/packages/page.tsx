import { PackageManagement } from "@/components/catalogue/package-management";
import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { listPackages, listTests } from "@/server/modules/catalogue/service";

export default async function Page() {
  const actor = await requirePageAccess("PACKAGE:VIEW");
  const db = getPrisma();
  const [packages, tests] = await Promise.all([
    listPackages(db, actor.id, {}),
    listTests(db, actor.id, {}),
  ]);
  return (
    <div className="page-container">
      <p className="eyebrow">CATALOGUE</p>
      <h1>Packages</h1>
      <PackageManagement
        packages={packages}
        tests={tests}
        canManage={actor.permissions.includes("PACKAGE:MANAGE")}
        canPrice={actor.permissions.includes("PRICING:MANAGE")}
      />
    </div>
  );
}
