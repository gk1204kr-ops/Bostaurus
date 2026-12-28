import "dotenv/config";
import { randomUUID } from "node:crypto";
import { beforeAll, afterAll, describe, it, expect, vi } from "vitest";
import { createMongoDbClient } from "@/server/db/mongo-client";
import { PrismaClient } from "@/server/db/types";
import { hashPassword } from "@/server/auth/password";
import { login, logout, authenticateToken, hashToken } from "@/server/auth/service";
import { loadAccess } from "@/server/auth/access";
import { authorize, hasZoneAccess } from "@/server/authorization/policy";
import * as service from "@/server/modules/access/service";
import { seed } from "../../prisma/seed";
import { NextRequest } from "next/server";
import { sessionCookie } from "@/server/auth/constants";
import { permissions } from "@/contracts/access";
const state = vi.hoisted(() => ({ db: null as unknown as PrismaClient }));
vi.mock("@/server/db/prisma", () => ({ getPrisma: () => state.db }));
import { GET as me } from "@/app/api/v1/auth/me/route";
import { POST as loginRoute } from "@/app/api/v1/auth/staff/login/route";
import { POST as logoutRoute } from "@/app/api/v1/auth/staff/logout/route";
import { PATCH as roleRoute } from "@/app/api/v1/staff/[id]/role/route";
const prefix = "p2test-" + randomUUID();
const userIds: string[] = [];
const zoneIds: string[] = [];
const roleIds: string[] = [];
const permissionIds: string[] = [];
let db: PrismaClient;
let passwordHash: string;
const password = "Tidal!Forest92Cloud";
async function user(role = "ADMIN", active = true) {
  const r = await db.role.findUniqueOrThrow({ where: { code: role } });
  const u = await db.user.create({
    data: {
      email: prefix + "-" + randomUUID() + "@example.test",
      name: prefix,
      isStaff: true,
      isActive: active,
      passwordHash,
      roles: { create: { roleId: r.id } },
    },
  });
  userIds.push(u.id);
  return u;
}
async function zone() {
  const z = await db.zone.create({
    data: { code: "T" + randomUUID().replaceAll("-", "").slice(0, 20).toUpperCase(), name: prefix },
  });
  zoneIds.push(z.id);
  return z;
}
function request(
  path: string,
  method = "GET",
  token?: string,
  body?: unknown,
  origin = "https://lab.test",
) {
  return new NextRequest("https://lab.test/api/v1/" + path, {
    method,
    headers: {
      origin,
      "Content-Type": "application/json",
      ...(token ? { cookie: sessionCookie + "=" + token } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}
beforeAll(async () => {
  if (!process.env.TEST_DATABASE_URL) throw new Error("Explicit TEST_DATABASE_URL is required");
  db = createMongoDbClient();
  state.db = db;
  await db.$queryRaw`SELECT 1`;
  passwordHash = await hashPassword(password);
});
afterAll(async () => {
  if (!db) return;
  // Exact IDs recorded by this run only. Never clear tables or alter seeded identities.
  await db.auditLog.deleteMany({
    where: {
      OR: [{ actorUserId: { in: userIds } }, { resourceId: { in: [...userIds, ...zoneIds] } }],
    },
  });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
  await db.zone.deleteMany({ where: { id: { in: zoneIds } } });
  await db.role.deleteMany({ where: { id: { in: roleIds } } });
  await db.permission.deleteMany({ where: { id: { in: permissionIds } } });
  await db.$disconnect();
});
describe("database-backed authentication", () => {
  it("normalizes login, persists only token hash, and emits safe access DTO", async () => {
    const u = await user();
    const result = await login(db, "  " + u.email!.toUpperCase() + "  ", password, prefix);
    expect(result.token).toHaveLength(43);
    const session = await db.authSession.findUniqueOrThrow({
      where: { tokenHash: hashToken(result.token) },
    });
    expect(session.tokenHash).not.toBe(result.token);
    expect(session.expiresAt.getTime() - session.createdAt.getTime()).toBeGreaterThan(
      7.9 * 3600000,
    );
    expect((await authenticateToken(db, result.token))?.id).toBe(u.id);
    expect(Object.keys(result.access).sort()).toEqual([
      "email",
      "globalZoneAccess",
      "id",
      "isActive",
      "name",
      "permissions",
      "roles",
      "zones",
    ]);
  });
  it("rejects unknown and inactive users generically", async () => {
    const u = await user("ADMIN", false);
    for (const email of [u.email!, prefix + "@missing.test"])
      await expect(login(db, email, password, prefix)).rejects.toMatchObject({
        code: "INVALID_CREDENTIALS",
      });
  });
  it("locks after five failures and allows recovery after expiration", async () => {
    const u = await user();
    for (let i = 0; i < 5; i++)
      await expect(login(db, u.email!, "incorrect", prefix)).rejects.toMatchObject({
        code: "INVALID_CREDENTIALS",
      });
    const locked = await db.user.findUniqueOrThrow({ where: { id: u.id } });
    expect(locked.failedAttempts).toBe(5);
    expect(locked.lockedUntil!.getTime()).toBeGreaterThan(Date.now());
    await expect(login(db, u.email!, password, prefix)).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
    await db.user.update({ where: { id: u.id }, data: { lockedUntil: new Date(0) } });
    expect((await login(db, u.email!, password, prefix)).access.id).toBe(u.id);
  });
  it("rejects expired, revoked, malformed, and inactive-user sessions", async () => {
    const u = await user();
    const a = await login(db, u.email!, password, prefix);
    await db.authSession.update({
      where: { tokenHash: hashToken(a.token) },
      data: { expiresAt: new Date(0) },
    });
    expect(await authenticateToken(db, a.token)).toBeNull();
    const b = await login(db, u.email!, password, prefix);
    await logout(db, b.token, prefix);
    expect(await authenticateToken(db, b.token)).toBeNull();
    expect(await authenticateToken(db, "invalid")).toBeNull();
    const c = await login(db, u.email!, password, prefix);
    await db.user.update({ where: { id: u.id }, data: { isActive: false } });
    expect(await authenticateToken(db, c.token)).toBeNull();
  });
  it("serves login/me/logout with protected cookie and no secrets", async () => {
    const u = await user();
    expect((await me(request("auth/me"))).status).toBe(401);
    const response = await loginRoute(
      request("auth/staff/login", "POST", undefined, { email: u.email, password }),
    );
    expect(response.status).toBe(200);
    const cookie = response.cookies.get(sessionCookie);
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe("lax");
    expect(cookie?.path).toBe("/");
    const body = await (await me(request("auth/me", "GET", cookie!.value))).json();
    expect(body.data.id).toBe(u.id);
    expect(JSON.stringify(body)).not.toMatch(
      /passwordHash|tokenHash|failedAttempts|lockedUntil|resetToken/,
    );
    expect((await logoutRoute(request("auth/staff/logout", "POST", cookie!.value))).status).toBe(
      200,
    );
    expect((await me(request("auth/me", "GET", cookie!.value))).status).toBe(401);
  });
});
describe("authority and scope", () => {
  it.each(["ADMIN", "LAB_ASSISTANT"])("blocks %s from role/staff/zone management", async (role) => {
    const actor = await user(role);
    const target = await user();
    const z = await zone();
    await expect(
      service.assignRole(db, actor.id, target.id, { role: "SUPER_ADMIN" }, prefix),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      service.createStaff(
        db,
        actor.id,
        { name: "x", email: "x@example.test", password, role: "SUPER_ADMIN" },
        prefix,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      service.saveZone(db, actor.id, z.id, { code: z.code, name: "Changed" }, prefix),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      service.assignZone(db, actor.id, target.id, { zoneId: z.id, assigned: true }, prefix),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("checks database assignments, inactive assignments and inactive zones", async () => {
    const actor = await user();
    const z = await zone();
    expect(hasZoneAccess((await loadAccess(db, actor.id))!, z.id)).toBe(false);
    await db.userZone.create({ data: { userId: actor.id, zoneId: z.id } });
    expect(hasZoneAccess((await loadAccess(db, actor.id))!, z.id)).toBe(true);
    await db.userZone.update({
      where: { userId_zoneId: { userId: actor.id, zoneId: z.id } },
      data: { isActive: false },
    });
    expect(hasZoneAccess((await loadAccess(db, actor.id))!, z.id)).toBe(false);
    await db.userZone.update({
      where: { userId_zoneId: { userId: actor.id, zoneId: z.id } },
      data: { isActive: true },
    });
    await db.zone.update({ where: { id: z.id }, data: { isActive: false } });
    expect(hasZoneAccess((await loadAccess(db, actor.id))!, z.id)).toBe(false);
  });
  it("gives Super Admin global active-zone access while requiring permissions", async () => {
    const actor = await user("SUPER_ADMIN");
    const z = await zone();
    const access = (await loadAccess(db, actor.id))!;
    expect(hasZoneAccess(access, z.id)).toBe(true);
    expect(() => authorize(access, "ZONE:UPDATE", z.id)).not.toThrow();
    expect(() => authorize({ ...access, permissions: [] }, "ZONE:UPDATE", z.id)).toThrow();
  });
  it("blocks generic profile escalation, self role changes and spoofed actors", async () => {
    const actor = await user("SUPER_ADMIN");
    await expect(
      service.updateStaff(
        db,
        actor.id,
        actor.id,
        { name: "x", email: actor.email, role: "SUPER_ADMIN" },
        prefix,
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(
      service.assignRole(db, actor.id, actor.id, { role: "ADMIN" }, prefix),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    const normal = await user();
    const session = await login(db, normal.email!, password, prefix);
    const r = await roleRoute(
      request("staff/" + normal.id + "/role", "PATCH", session.token, {
        role: "SUPER_ADMIN",
        userId: actor.id,
      }),
    );
    expect(r.status).toBe(403);
    expect(
      (
        await roleRoute(
          request(
            "staff/" + normal.id + "/role",
            "PATCH",
            session.token,
            { role: "SUPER_ADMIN" },
            "https://evil.test",
          ),
        )
      ).status,
    ).toBe(403);
  });
  it("supports staff/zone mutations with audit records and session revocation", async () => {
    const actor = await user("SUPER_ADMIN");
    const created = await service.createStaff(
      db,
      actor.id,
      { name: prefix, email: prefix + "-created@example.test", password, role: "ADMIN" },
      prefix,
    );
    userIds.push(created.id);
    expect(Object.keys(created)).not.toContain("passwordHash");
    const z = await service.saveZone(
      db,
      actor.id,
      undefined,
      { code: "T" + randomUUID().replaceAll("-", "").slice(0, 20).toUpperCase(), name: prefix },
      prefix,
    );
    zoneIds.push(z.id);
    await service.assignZone(db, actor.id, created.id, { zoneId: z.id, assigned: true }, prefix);
    expect((await loadAccess(db, created.id))!.zones.map((z) => z.id)).toContain(z.id);
    await service.assignZone(db, actor.id, created.id, { zoneId: z.id, assigned: false }, prefix);
    expect((await loadAccess(db, created.id))!.zones).toEqual([]);
    await service.updateStaff(
      db,
      actor.id,
      created.id,
      { name: prefix + " edited", email: created.email },
      prefix,
    );
    const session = await login(db, created.email!, password, prefix);
    await service.assignRole(db, actor.id, created.id, { role: "LAB_ASSISTANT" }, prefix);
    expect(await authenticateToken(db, session.token)).toBeNull();
    await service.setStaffActive(db, actor.id, created.id, { isActive: false }, prefix);
    await service.setZoneActive(db, actor.id, z.id, { isActive: false }, prefix);
    await expect(
      service.assignZone(db, actor.id, created.id, { zoneId: z.id, assigned: true }, prefix),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    const audits = await db.auditLog.findMany({ where: { actorUserId: actor.id } });
    expect(audits.some((a) => a.action === "STAFF_CREATED" && a.resourceId === created.id)).toBe(
      true,
    );
    expect(audits.some((a) => a.action === "ZONE_CREATED" && a.resourceId === z.id)).toBe(true);
    expect(audits.some((a) => a.action === "ROLE_CHANGED")).toBe(true);
    expect(JSON.stringify(audits)).not.toContain(password);
  });
  it("rejects inactive and unknown roles", async () => {
    const actor = await user();
    const role = await db.role.create({ data: { code: prefix, isActive: false } });
    roleIds.push(role.id);
    await db.userRole.deleteMany({ where: { userId: actor.id } });
    await db.userRole.create({ data: { userId: actor.id, roleId: role.id } });
    expect(await loadAccess(db, actor.id)).toBeNull();
    await db.role.update({ where: { id: role.id }, data: { isActive: true } });
    expect(await loadAccess(db, actor.id)).toBeNull();
  });
});
describe("actual constraints and seeding", () => {
  it("rejects duplicate and non-normalized emails", async () => {
    const u = await user();
    await expect(db.user.create({ data: { email: u.email, name: prefix } })).rejects.toMatchObject({
      code: "P2002",
    });
    await expect(
      db.user.create({ data: { email: u.email!.toUpperCase(), name: prefix } }),
    ).rejects.toThrow();
  });
  it("rejects duplicate role, permission and zone codes", async () => {
    const role = await db.role.create({ data: { code: prefix + "-unique" } });
    roleIds.push(role.id);
    await expect(db.role.create({ data: { code: role.code } })).rejects.toMatchObject({
      code: "P2002",
    });
    const permission = await db.permission.create({ data: { code: prefix } });
    permissionIds.push(permission.id);
    await expect(db.permission.create({ data: { code: permission.code } })).rejects.toMatchObject({
      code: "P2002",
    });
    const z = await zone();
    await expect(db.zone.create({ data: { code: z.code, name: prefix } })).rejects.toMatchObject({
      code: "P2002",
    });
  });
  it("rejects duplicate role and zone assignments", async () => {
    const u = await user();
    const r = await db.userRole.findFirstOrThrow({ where: { userId: u.id } });
    await expect(db.userRole.create({ data: r })).rejects.toMatchObject({ code: "P2002" });
    const z = await zone();
    await db.userZone.create({ data: { userId: u.id, zoneId: z.id } });
    await expect(
      db.userZone.create({ data: { userId: u.id, zoneId: z.id } }),
    ).rejects.toMatchObject({ code: "P2002" });
  });
  it("seed is idempotent and preserves bootstrap password", async () => {
    const email = process.env.SEED_SUPER_ADMIN_EMAIL!;
    const before = await db.user.findUniqueOrThrow({ where: { email } });
    const zonesBefore = await db.zone.findMany({ select: { id: true }, orderBy: { id: "asc" } });
    const first = await seed(db, email, process.env.SEED_SUPER_ADMIN_PASSWORD!);
    const second = await seed(db, email, "different-password-not-used");
    expect(first).toBe(second);
    const after = await db.user.findUniqueOrThrow({ where: { id: first } });
    expect(after.passwordHash === before.passwordHash).toBe(true);
    expect(
      await db.rolePermission.count({
        where: { role: { code: { in: ["SUPER_ADMIN", "ADMIN", "LAB_ASSISTANT"] } } },
      }),
    ).toBe(permissions.length + 13 + 13); // Admin and Lab also receive scoped analytics access.
    expect(await db.zone.findMany({ select: { id: true }, orderBy: { id: "asc" } })).toEqual(
      zonesBefore,
    );
  });
});
