import "server-only";
import type { Prisma, PrismaClient } from "@/server/db/types";
import type { AccessDto, StaffDto } from "@/contracts/access";
import { permissions as allPermissions, staffRoles } from "@/contracts/access";

export const staffInclude = {
  roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
  zones: { include: { zone: true } },
} satisfies Prisma.UserInclude;
type StaffRecord = Prisma.UserGetPayload<{ include: typeof staffInclude }>;
export function staffDto(user: StaffRecord): StaffDto {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    isActive: user.isActive,
    roles: user.roles
      .filter(({ role }) => role.isActive && staffRoles.some((code) => code === role.code))
      .map(({ role }) => role.code),
    zones: user.zones
      .filter((assignment) => assignment.isActive)
      .map(({ zone }) => ({
        id: zone.id,
        name: zone.name,
        code: zone.code,
        isActive: zone.isActive,
      })),
  };
}
export async function loadAccess(
  db: PrismaClient | Prisma.TransactionClient,
  userId: string,
): Promise<AccessDto | null> {
  const user = await db.user.findUnique({ where: { id: userId }, include: staffInclude });
  if (!user?.isStaff || user.accountType !== "STAFF" || !user.isActive) return null;
  const dto = staffDto(user);
  if (!dto.roles.length) return null;
  const globalZoneAccess = dto.roles.includes("SUPER_ADMIN");
  const zones = globalZoneAccess
    ? await db.zone.findMany({
        where: { isActive: true },
        select: { id: true, code: true, name: true, isActive: true },
        orderBy: { name: "asc" },
      })
    : dto.zones.filter((zone) => zone.isActive);
  return {
    ...dto,
    zones,
    globalZoneAccess,
    permissions: [
      ...new Set([
        ...user.roles
          .filter(({ role }) => role.isActive && dto.roles.includes(role.code))
          .flatMap(({ role }) => role.permissions.map(({ permission }) => permission.code)),
        ...(globalZoneAccess ? allPermissions : []),
        ...(dto.roles.includes("ADMIN") ? ["CMS:VIEW", "CMS:MANAGE"] : []),
      ]),
    ],
  };
}
