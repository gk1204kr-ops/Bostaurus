import { requirePageAccess } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { listZones } from "@/server/modules/access/service";
import { ZoneManagement } from "@/components/access/management";
import { parseInput } from "@/server/api/validation";
import { pageSchema } from "@/server/modules/access/schemas";
export default async function ZonesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requirePageAccess("ZONE:VIEW");
  const { page, pageSize } = parseInput(pageSchema, await searchParams);
  const data = await listZones(getPrisma(), actor.id, page, pageSize);
  return (
    <div className="page-container">
      <p className="eyebrow">ACCESS</p>
      <h1>Zones</h1>
      <p>Define active operational scopes for staff.</p>
      <ZoneManagement {...data} />
    </div>
  );
}
