import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { listPricing } from "@/server/modules/catalogue/service";
import { PricingManagement } from "@/components/catalogue/pricing-management";
export default async function Page() {
  const actor = await requirePageAccess("PRICING:VIEW");
  const pricing = await listPricing(getPrisma(), actor.id);
  return (
    <div className="page-container">
      <p className="eyebrow">CATALOGUE</p>
      <h1>Pricing</h1>
      <p className="page-intro">
        Set effective-dated test and package prices, review history, and retire prices without
        deleting financial records.
      </p>
      <PricingManagement {...pricing} canManage={actor.permissions.includes("PRICING:MANAGE")} />
    </div>
  );
}
