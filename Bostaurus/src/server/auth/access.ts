import "server-only";
import type { Prisma, PrismaClient } from "@/server/db/types";
import type { AccessDto, StaffDto } from "@/contracts/access";
import { permissions as allPermissions, staffRoles } from "@/contracts/access";

export const staffInclude = {
  roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
  zones: { include: { zone: true } },
} satisfies Prisma.UserInclude;

type StaffRecord = Prisma.UserGetPayload<{ include: typeof staffInclude }>;

function isAllowedRole(role: { code: string; isActive: boolean; isSystem: boolean; isCustom?: boolean }) {
  if (!role.isActive) return false;
  if (role.isCustom) return true;
  return role.isSystem && staffRoles.some((code) => code === role.code);
}

function validCustomPermissions(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  const validSet = new Set<string>(allPermissions);
  return [...new Set(list.filter((item): item is string => typeof item === "string" && validSet.has(item)))];
}

export function staffDto(user: StaffRecord): StaffDto {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    isActive: user.isActive,
    roles: user.roles.filter(({ role }) => isAllowedRole(role)).map(({ role }) => role.code),
    customPermissions: validCustomPermissions(user.customPermissions),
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
  if ("$aggregateRaw" in db && typeof db.$aggregateRaw === "function") {
    const rows = await db.$aggregateRaw<{
      _id: string;
      email: string | null;
      name: string;
      isActive: boolean;
      isStaff: boolean;
      accountType: string;
      customPermissions?: string[];
      userRoles: Array<{
        role: {
          code: string;
          isActive: boolean;
          isSystem?: boolean;
          isCustom?: boolean;
        };
        rolePermissions: Array<{ permission: { code: string } }>;
      }>;
      userZones: Array<{
        isActive: boolean;
        zone: { _id: string; name: string; code: string; isActive: boolean };
      }>;
    }>("User", [
      { $match: { _id: userId, isStaff: true, accountType: "STAFF", isActive: true } },
      {
        $lookup: {
          from: "UserRole",
          localField: "_id",
          foreignField: "userId",
          as: "userRoles",
          pipeline: [
            { $lookup: { from: "Role", localField: "roleId", foreignField: "_id", as: "role" } },
            { $unwind: "$role" },
            {
              $lookup: {
                from: "RolePermission",
                localField: "role._id",
                foreignField: "roleId",
                as: "rolePermissions",
                pipeline: [
                  {
                    $lookup: {
                      from: "Permission",
                      localField: "permissionId",
                      foreignField: "_id",
                      as: "permission",
                    },
                  },
                  { $unwind: "$permission" },
                ],
              },
            },
          ],
        },
      },
      {
        $lookup: {
          from: "UserZone",
          localField: "_id",
          foreignField: "userId",
          as: "userZones",
          pipeline: [
            { $lookup: { from: "Zone", localField: "zoneId", foreignField: "_id", as: "zone" } },
            { $unwind: "$zone" },
          ],
        },
      },
    ]);

    const user = rows[0];
    if (!user) return null;
    const activeRoleEntries = user.userRoles.filter(({ role }) =>
      isAllowedRole({
        code: role.code,
        isActive: role.isActive,
        isSystem: role.isSystem ?? true,
        isCustom: role.isCustom ?? false,
      }),
    );
    const activeRoles = activeRoleEntries.map((entry) => entry.role.code);
    if (!activeRoles.length) return null;

    const globalZoneAccess = activeRoles.includes("SUPER_ADMIN");
    const assignedZones = user.userZones
      .filter((assignment) => assignment.isActive && assignment.zone.isActive)
      .map(({ zone }) => ({
        id: zone._id,
        name: zone.name,
        code: zone.code,
        isActive: zone.isActive,
      }));
    const zones = globalZoneAccess
      ? await db.zone.findMany({
          where: { isActive: true },
          select: { id: true, code: true, name: true, isActive: true },
          orderBy: { name: "asc" },
        })
      : assignedZones;
    const rolePermissions = activeRoleEntries.flatMap((entry) =>
      (entry.rolePermissions ?? []).map(({ permission }) => permission.code),
    );
    const customPerms = validCustomPermissions(user.customPermissions);
    const hasCustomGrant =
      activeRoleEntries.some((entry) => Boolean(entry.role.isCustom)) || customPerms.length > 0;

    return {
      id: user._id,
      email: user.email,
      name: user.name,
      isActive: user.isActive,
      roles: activeRoles,
      customPermissions: customPerms,
      zones,
      globalZoneAccess,
      hasCustomGrant,
      permissions: [
        ...new Set([
          ...rolePermissions,
          ...customPerms,
          ...(globalZoneAccess ? allPermissions : []),
        ]),
      ],
    };
  }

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
  const activeRoleEntries = user.roles.filter(({ role }) => isAllowedRole(role));
  const customPerms = validCustomPermissions(user.customPermissions);
  const hasCustomGrant =
    activeRoleEntries.some(({ role }) => Boolean(role.isCustom)) || customPerms.length > 0;

  return {
    ...dto,
    zones,
    globalZoneAccess,
    hasCustomGrant,
    permissions: [
      ...new Set([
        ...activeRoleEntries.flatMap(({ role }) =>
          role.permissions.map(({ permission }) => permission.code),
        ),
        ...customPerms,
        ...(globalZoneAccess ? allPermissions : []),
      ]),
    ],
  };
}
