import "server-only";
import type { Prisma, PrismaClient } from "@/server/db/types";
import { AppError } from "@/server/api/errors";
import { authorize } from "@/server/authorization/policy";
import { loadAccess, staffDto, staffInclude } from "@/server/auth/access";
import { hashPassword } from "@/server/auth/password";
import type { PermissionCode } from "@/contracts/access";
import { parseInput } from "@/server/api/validation";
import {
  activeSchema,
  adminResetPasswordSchema,
  assignmentSchema,
  createCustomRoleSchema,
  createStaffSchema,
  profileSchema,
  roleSchema,
  updateRolePermissionsSchema,
  userPermissionsSchema,
  zoneAssignmentsSchema,
  zoneSchema,
} from "./schemas";

// Reload authority inside the transaction; role changes serialize against other privilege mutations.
async function mutation<T>(
  db: PrismaClient,
  actorId: string,
  permission: PermissionCode,
  action: string,
  resourceType: string,
  resourceId: string | undefined,
  requestId: string,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
) {
  try {
    return await db.$transaction(
      async (tx) => {
        await tx.$lock("access-mutation:284102");
        authorize(await loadAccess(tx, actorId), permission);
        const result = await work(tx);
        const resultId =
          typeof result === "object" &&
          result !== null &&
          "id" in result &&
          typeof result.id === "string"
            ? result.id
            : undefined;
        await tx.auditLog.create({
          data: {
            actorUserId: actorId,
            action,
            resourceType,
            resourceId: resourceId ?? resultId,
            requestId,
          },
        });
        return result;
      },
      { timeout: 15000 },
    );
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002")
      throw new AppError("CONFLICT");
    throw error;
  }
}
async function targetStaff(tx: Prisma.TransactionClient, id: string) {
  const user = await tx.user.findUnique({ where: { id }, include: staffInclude });
  if (!user?.isStaff) throw new AppError("NOT_FOUND");
  return user;
}
async function revokeStaffSessions(tx: Prisma.TransactionClient, userId: string) {
  const now = new Date();
  await Promise.all([
    tx.authSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: now },
    }),
    tx.customerSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: now },
    }),
  ]);
}
async function protectLastSuper(tx: Prisma.TransactionClient, id: string) {
  const user = await targetStaff(tx, id);
  if (
    user.isActive &&
    user.roles.some(({ role }) => role.code === "SUPER_ADMIN" && role.isActive)
  ) {
    const others = await tx.user.count({
      where: {
        id: { not: id },
        isActive: true,
        isStaff: true,
        roles: { some: { role: { code: "SUPER_ADMIN", isActive: true } } },
      },
    });
    if (!others) throw new AppError("CONFLICT");
  }
}
export const zoneSelect = {
  id: true,
  code: true,
  name: true,
  description: true,
  isActive: true,
} as const;
export async function listStaff(db: PrismaClient, actorId: string, page: number, pageSize: number) {
  authorize(await loadAccess(db, actorId), "STAFF:VIEW");
  const where = { isStaff: true };
  const [rows, total] = await db.$transaction([
    db.user.findMany({
      where,
      include: staffInclude,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.user.count({ where }),
  ]);
  return { items: rows.map(staffDto), pagination: { page, pageSize, total } };
}
export async function getStaff(db: PrismaClient, actorId: string, id: string) {
  authorize(await loadAccess(db, actorId), "STAFF:VIEW");
  return staffDto(await targetStaff(db, id));
}
export async function createStaff(
  db: PrismaClient,
  actorId: string,
  raw: unknown,
  requestId: string,
) {
  authorize(await loadAccess(db, actorId), "STAFF:CREATE");
  const input = parseInput(createStaffSchema, raw);
  const passwordHash = await hashPassword(input.password);
  return mutation(
    db,
    actorId,
    "STAFF:CREATE",
    "STAFF_CREATED",
    "User",
    undefined,
    requestId,
    async (tx) => {
      authorize(await loadAccess(tx, actorId), "STAFF:ASSIGN_ROLE");
      const role = await tx.role.findUnique({ where: { code: input.role } });
      if (!role?.isActive || (!role.isSystem && !role.isCustom))
        throw new AppError("VALIDATION_ERROR");
      const user = await tx.user.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash,
          isStaff: true,
          customPermissions:
            input.customPermissions && input.role !== "SUPER_ADMIN" ? input.customPermissions : [],
          roles: { create: { roleId: role.id } },
        },
        include: staffInclude,
      });
      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "ROLE_ASSIGNED",
          resourceType: "User",
          resourceId: user.id,
          requestId,
          metadata: { role: role.code },
        },
      });
      return staffDto(user);
    },
  );
}
export async function updateStaff(
  db: PrismaClient,
  actorId: string,
  id: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(profileSchema, raw);
  return mutation(
    db,
    actorId,
    "STAFF:UPDATE",
    "STAFF_UPDATED",
    "User",
    id,
    requestId,
    async (tx) => {
      await targetStaff(tx, id);
      return staffDto(await tx.user.update({ where: { id }, data: input, include: staffInclude }));
    },
  );
}
export async function setStaffActive(
  db: PrismaClient,
  actorId: string,
  id: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(activeSchema, raw);
  return mutation(
    db,
    actorId,
    input.isActive ? "STAFF:ACTIVATE" : "STAFF:DEACTIVATE",
    input.isActive ? "STAFF_ACTIVATED" : "STAFF_DEACTIVATED",
    "User",
    id,
    requestId,
    async (tx) => {
      await targetStaff(tx, id);
      if (!input.isActive) {
        if (id === actorId) throw new AppError("CONFLICT");
        await protectLastSuper(tx, id);
      }
      const user = await tx.user.update({ where: { id }, data: input, include: staffInclude });
      if (!input.isActive) await revokeStaffSessions(tx, id);
      return staffDto(user);
    },
  );
}
export async function assignRole(
  db: PrismaClient,
  actorId: string,
  id: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(roleSchema, raw);
  return mutation(
    db,
    actorId,
    "STAFF:ASSIGN_ROLE",
    "ROLE_CHANGED",
    "User",
    id,
    requestId,
    async (tx) => {
      await targetStaff(tx, id);
      if (id === actorId) throw new AppError("FORBIDDEN");
      if (input.role !== "SUPER_ADMIN") await protectLastSuper(tx, id);
      const role = await tx.role.findUnique({ where: { code: input.role } });
      if ((!role?.isSystem && !role?.isCustom) || !role.isActive)
        throw new AppError("VALIDATION_ERROR");
      await tx.userRole.deleteMany({ where: { userId: id } });
      await tx.userRole.create({ data: { userId: id, roleId: role.id } });
      if (input.role === "SUPER_ADMIN") {
        await tx.userZone.updateMany({ where: { userId: id }, data: { isActive: false } });
      }
      await revokeStaffSessions(tx, id);
      return staffDto(await targetStaff(tx, id));
    },
  );
}
export async function listRolesDetailed(db: PrismaClient, actorId: string) {
  authorize(await loadAccess(db, actorId), "ROLE:VIEW");
  const rows = await db.role.findMany({
    where: { OR: [{ isSystem: true }, { isCustom: true }] },
    include: { permissions: { include: { permission: true } } },
    orderBy: [{ isSystem: "desc" }, { code: "asc" }],
  });
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name ?? r.code,
    description: r.description ?? null,
    isSystem: r.isSystem,
    isCustom: Boolean(r.isCustom),
    isActive: r.isActive,
    permissions: r.permissions.map((rp) => rp.permission.code),
  }));
}
export async function createCustomRole(
  db: PrismaClient,
  actorId: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(createCustomRoleSchema, raw);
  return mutation(
    db,
    actorId,
    "ROLE:MANAGE",
    "CUSTOM_ROLE_CREATED",
    "Role",
    undefined,
    requestId,
    async (tx) => {
      await tx.permission.createMany({
        data: input.permissions.map((code) => ({ code })),
        skipDuplicates: true,
      });
      const perms = await tx.permission.findMany({
        where: { code: { in: input.permissions } },
      });
      const created = await tx.role.create({
        data: {
          code: input.code,
          name: input.name,
          description: input.description ?? null,
          isSystem: false,
          isCustom: true,
          isActive: true,
        },
      });
      if (perms.length > 0) {
        await tx.rolePermission.createMany({
          data: perms.map((p) => ({ roleId: created.id, permissionId: p.id })),
          skipDuplicates: true,
        });
      }
      return {
        id: created.id,
        code: created.code,
        name: created.name,
        description: created.description,
        isSystem: false,
        isCustom: true,
        isActive: true,
        permissions: input.permissions,
      };
    },
  );
}
export async function updateRolePermissions(
  db: PrismaClient,
  actorId: string,
  roleId: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(updateRolePermissionsSchema, raw);
  return mutation(
    db,
    actorId,
    "ROLE:MANAGE",
    "ROLE_PERMISSIONS_UPDATED",
    "Role",
    roleId,
    requestId,
    async (tx) => {
      const existing = await tx.role.findUnique({ where: { id: roleId } });
      if (!existing || (!existing.isSystem && !existing.isCustom)) throw new AppError("NOT_FOUND");
      if (existing.code === "SUPER_ADMIN") throw new AppError("CONFLICT");
      await tx.permission.createMany({
        data: input.permissions.map((code) => ({ code })),
        skipDuplicates: true,
      });
      const perms = await tx.permission.findMany({
        where: { code: { in: input.permissions } },
      });
      if (input.name !== undefined || input.description !== undefined || input.isActive !== undefined) {
        await tx.role.update({
          where: { id: roleId },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
            ...(input.isActive !== undefined && !existing.isSystem
              ? { isActive: input.isActive }
              : {}),
          },
        });
      }
      await tx.rolePermission.deleteMany({ where: { roleId } });
      if (perms.length > 0) {
        await tx.rolePermission.createMany({
          data: perms.map((p) => ({ roleId, permissionId: p.id })),
          skipDuplicates: true,
        });
      }
      const userRoles = await tx.userRole.findMany({
        where: { roleId },
        select: { userId: true },
      });
      for (const ur of userRoles) {
        await revokeStaffSessions(tx, ur.userId);
      }
      return { id: roleId, code: existing.code, permissions: input.permissions };
    },
  );
}
export async function setUserPermissions(
  db: PrismaClient,
  actorId: string,
  id: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(userPermissionsSchema, raw);
  return mutation(
    db,
    actorId,
    "STAFF:ASSIGN_ROLE",
    "STAFF_PERMISSIONS_UPDATED",
    "User",
    id,
    requestId,
    async (tx) => {
      await targetStaff(tx, id);
      const updated = await tx.user.update({
        where: { id },
        data: { customPermissions: [...new Set(input.permissions)] },
        include: staffInclude,
      });
      await revokeStaffSessions(tx, id);
      return staffDto(updated);
    },
  );
}
export async function adminResetStaffPassword(
  db: PrismaClient,
  actorId: string,
  id: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(adminResetPasswordSchema, raw);
  const passwordHash = await hashPassword(input.password);
  return mutation(
    db,
    actorId,
    "STAFF:PASSWORD_RESET",
    "STAFF_PASSWORD_RESET",
    "User",
    id,
    requestId,
    async (tx) => {
      await targetStaff(tx, id);
      await tx.user.update({
        where: { id },
        data: { passwordHash, failedAttempts: 0, lockedUntil: null },
      });
      await revokeStaffSessions(tx, id);
      return { id, reset: true };
    },
  );
}
export async function assignZones(
  db: PrismaClient,
  actorId: string,
  id: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(zoneAssignmentsSchema, raw);
  const zoneIds = [...new Set(input.zoneIds)];
  return mutation(
    db,
    actorId,
    "STAFF:ASSIGN_ZONE",
    "STAFF_ZONE_SCOPE_REPLACED",
    "User",
    id,
    requestId,
    async (tx) => {
      const staff = await targetStaff(tx, id);
      const isSuperAdmin = staff.roles.some(
        ({ role }) => role.code === "SUPER_ADMIN" && role.isActive,
      );
      if (isSuperAdmin && zoneIds.length) throw new AppError("VALIDATION_ERROR");
      const zones = zoneIds.length
        ? await tx.zone.findMany({ where: { id: { in: zoneIds }, isActive: true } })
        : [];
      if (zones.length !== zoneIds.length) throw new AppError("VALIDATION_ERROR");
      await tx.userZone.updateMany({ where: { userId: id }, data: { isActive: false } });
      for (const zone of zones) {
        await tx.userZone.upsert({
          where: { userId_zoneId: { userId: id, zoneId: zone.id } },
          create: { userId: id, zoneId: zone.id },
          update: { isActive: true },
        });
      }
      await revokeStaffSessions(tx, id);
      return staffDto(await targetStaff(tx, id));
    },
  );
}
export async function assignZone(
  db: PrismaClient,
  actorId: string,
  id: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(assignmentSchema, raw);
  return mutation(
    db,
    actorId,
    "STAFF:ASSIGN_ZONE",
    input.assigned ? "ZONE_ASSIGNED" : "ZONE_REMOVED",
    "User",
    id,
    requestId,
    async (tx) => {
      await targetStaff(tx, id);
      const zone = await tx.zone.findUnique({ where: { id: input.zoneId } });
      if (!zone) throw new AppError("NOT_FOUND");
      if (input.assigned && !zone.isActive) throw new AppError("VALIDATION_ERROR");
      if (input.assigned)
        await tx.userZone.upsert({
          where: { userId_zoneId: { userId: id, zoneId: zone.id } },
          create: { userId: id, zoneId: zone.id },
          update: { isActive: true },
        });
      else
        await tx.userZone.updateMany({
          where: { userId: id, zoneId: zone.id },
          data: { isActive: false },
        });
      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "STAFF_ZONE_SCOPE_CHANGED",
          resourceType: "User",
          resourceId: id,
          zoneId: zone.id,
          requestId,
          metadata: { assigned: input.assigned },
        },
      });
      return staffDto(await targetStaff(tx, id));
    },
  );
}
export async function listZones(db: PrismaClient, actorId: string, page: number, pageSize: number) {
  authorize(await loadAccess(db, actorId), "ZONE:VIEW");
  const [items, total] = await db.$transaction([
    db.zone.findMany({
      select: zoneSelect,
      orderBy: { code: "asc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.zone.count(),
  ]);
  return { items, pagination: { page, pageSize, total } };
}
export async function getZone(db: PrismaClient, actorId: string, id: string) {
  authorize(await loadAccess(db, actorId), "ZONE:VIEW");
  const zone = await db.zone.findUnique({ where: { id }, select: zoneSelect });
  if (!zone) throw new AppError("NOT_FOUND");
  return zone;
}
export async function saveZone(
  db: PrismaClient,
  actorId: string,
  id: string | undefined,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(zoneSchema, raw);
  return mutation(
    db,
    actorId,
    id ? "ZONE:UPDATE" : "ZONE:CREATE",
    id ? "ZONE_UPDATED" : "ZONE_CREATED",
    "Zone",
    id,
    requestId,
    async (tx) => {
      if (id && !(await tx.zone.findUnique({ where: { id } }))) throw new AppError("NOT_FOUND");
      return id
        ? tx.zone.update({ where: { id }, data: input, select: zoneSelect })
        : tx.zone.create({ data: input, select: zoneSelect });
    },
  );
}
export async function setZoneActive(
  db: PrismaClient,
  actorId: string,
  id: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(activeSchema, raw);
  return mutation(
    db,
    actorId,
    input.isActive ? "ZONE:UPDATE" : "ZONE:DEACTIVATE",
    input.isActive ? "ZONE_ACTIVATED" : "ZONE_DEACTIVATED",
    "Zone",
    id,
    requestId,
    async (tx) => {
      if (!(await tx.zone.findUnique({ where: { id } }))) throw new AppError("NOT_FOUND");
      return tx.zone.update({ where: { id }, data: input, select: zoneSelect });
    },
  );
}
export async function listAudit(db: PrismaClient, actorId: string, page: number, pageSize: number) {
  authorize(await loadAccess(db, actorId), "AUDIT:VIEW");
  const [items, total] = await db.$transaction([
    db.auditLog.findMany({
      select: {
        id: true,
        actorUserId: true,
        action: true,
        resourceType: true,
        resourceId: true,
        zoneId: true,
        requestId: true,
        createdAt: true,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.auditLog.count(),
  ]);
  return { items, pagination: { page, pageSize, total } };
}
