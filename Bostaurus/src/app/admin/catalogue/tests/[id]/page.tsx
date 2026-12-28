import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { getTest, listParameters, listSampleTypes } from "@/server/modules/catalogue/service";
import { TestDetail } from "@/components/catalogue/test-detail";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePageAccess("CATALOGUE:VIEW");
  const db = getPrisma();
  const id = (await params).id;
  const [test, sampleTypes, parameters] = await Promise.all([
    getTest(db, actor.id, id),
    listSampleTypes(db, actor.id, { active: "true" }),
    listParameters(db, actor.id, { active: "true" }),
  ]);
  return (
    <TestDetail
      test={test}
      sampleTypes={sampleTypes}
      parameters={parameters}
      canManage={actor.permissions.includes("CATALOGUE:UPDATE")}
      canPublish={actor.permissions.includes("CATALOGUE:PUBLISH")}
      canPrice={actor.permissions.includes("PRICING:MANAGE")}
    />
  );
}
