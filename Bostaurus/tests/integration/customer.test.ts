import "dotenv/config";
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createMongoDbClient } from "@/server/db/mongo-client";
import { PrismaClient } from "@/server/db/types";
import { NextRequest } from "next/server";
const routeState = vi.hoisted(() => ({ db: null as unknown as PrismaClient }));
vi.mock("@/server/db/prisma", () => ({ getPrisma: () => routeState.db }));
import { GET as staffMe } from "@/app/api/v1/auth/me/route";
import { GET as customerMe } from "@/app/api/v1/auth/customer/me/route";
import {
  requireCustomer,
  revokeCustomerSession,
  rotateCustomerSession,
} from "@/server/auth/customer";
import * as customer from "@/server/modules/customer/service";

const digits = randomBytes(5).toString("hex").replace(/[a-f]/g, "7").slice(0, 9);
const phones = ["+919" + digits, "+918" + digits];
const zoneCode = "P4" + randomBytes(6).toString("hex").toUpperCase();
const postalCode = "9" + String(randomBytes(4).readUInt32BE(0) % 100000).padStart(5, "0");
const otp = String(randomBytes(4).readUInt32BE(0) % 1000000).padStart(6, "0");
const userIds: string[] = [],
  areaIds: string[] = [];
let zoneId = "",
  db: PrismaClient,
  superId = "",
  adminId = "",
  labId = "";

beforeAll(async () => {
  vi.stubEnv("APP_ENV", "test");
  vi.stubEnv("OTP_DEV_BYPASS", "true");
  vi.stubEnv("OTP_DEV_CODE", otp);
  vi.stubEnv("OTP_HASH_KEY", randomBytes(32).toString("hex"));
  db = createMongoDbClient();
  routeState.db = db;
  superId = (
    await db.user.findFirstOrThrow({
      where: { isStaff: true, roles: { some: { role: { code: "SUPER_ADMIN" } } } },
    })
  ).id;
  adminId = (
    await db.user.findFirstOrThrow({
      where: { isStaff: true, roles: { some: { role: { code: "ADMIN" } } } },
    })
  ).id;
  labId = (
    await db.user.findFirstOrThrow({
      where: { isStaff: true, roles: { some: { role: { code: "LAB_ASSISTANT" } } } },
    })
  ).id;
});
afterAll(async () => {
  if (!db) return;
  await db.auditLog.deleteMany({
    where: { resourceType: "ZoneServiceArea", resourceId: { in: areaIds } },
  });
  await db.zoneServiceArea.deleteMany({ where: { id: { in: areaIds } } });
  if (zoneId) await db.zone.delete({ where: { id: zoneId } });
  await db.user.deleteMany({ where: { phone: { in: phones } } });
  await db.customerOtpChallenge.deleteMany({ where: { normalizedPhone: { in: phones } } });
  await db.$disconnect();
  vi.unstubAllEnvs();
});
describe("customer foundation", () => {
  it("bounds OTP attempts, creates one account, rotates sessions and enforces ownership", async () => {
    await customer.requestOtp(db, { phone: phones[0] });
    await expect(customer.requestOtp(db, { phone: phones[0] })).rejects.toMatchObject({
      code: "RATE_LIMITED",
    });
    for (let attempt = 0; attempt < 5; attempt++)
      await expect(
        customer.verifyOtp(db, { phone: phones[0], code: "000000" === otp ? "111111" : "000000" }),
      ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
    await expect(customer.verifyOtp(db, { phone: phones[0], code: otp })).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
    await db.customerOtpChallenge.updateMany({
      where: { normalizedPhone: phones[0] },
      data: { createdAt: new Date(Date.now() - 61000), expiresAt: new Date(Date.now() - 1000) },
    });
    await expect(customer.verifyOtp(db, { phone: phones[0], code: otp })).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
    await customer.requestOtp(db, { phone: phones[0] });
    const first = await customer.verifyOtp(db, { phone: phones[0], code: otp });
    userIds.push(first.customer.id);
    await expect(customer.verifyOtp(db, { phone: phones[0], code: otp })).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
    const request = (token: string) =>
      new Request("https://lab.test/api/v1/auth/customer/me", {
        headers: { authorization: "Bearer " + token },
      });
    expect((await requireCustomer(db, request(first.tokens.accessToken))).id).toBe(
      first.customer.id,
    );
    const rotated = await rotateCustomerSession(db, first.tokens.refreshToken);
    await expect(rotateCustomerSession(db, first.tokens.refreshToken)).rejects.toMatchObject({
      code: "AUTHENTICATION_REQUIRED",
    });
    await expect(requireCustomer(db, request(first.tokens.accessToken))).rejects.toMatchObject({
      code: "AUTHENTICATION_REQUIRED",
    });
    expect((await requireCustomer(db, request(rotated.accessToken))).id).toBe(first.customer.id);
    expect(
      (
        await customerMe(
          new NextRequest("https://lab.test/api/v1/auth/customer/me", {
            headers: { authorization: "Bearer " + rotated.accessToken },
          }),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await staffMe(
          new NextRequest("https://lab.test/api/v1/auth/me", {
            headers: { authorization: "Bearer " + rotated.accessToken },
          }),
        )
      ).status,
    ).toBe(401);
    await expect(
      requireCustomer(
        db,
        new Request("https://lab.test/api/v1/auth/customer/me", {
          headers: { cookie: "bostaurus_staff=unused" },
        }),
      ),
    ).rejects.toMatchObject({ code: "AUTHENTICATION_REQUIRED" });
    await revokeCustomerSession(db, request(rotated.accessToken));
    await expect(requireCustomer(db, request(rotated.accessToken))).rejects.toMatchObject({
      code: "AUTHENTICATION_REQUIRED",
    });
    await customer.requestOtp(db, { phone: phones[1] });
    const second = await customer.verifyOtp(db, { phone: phones[1], code: otp });
    userIds.push(second.customer.id);
    const address = await customer.saveAddress(db, first.customer.id, undefined, {
      recipientName: "One",
      addressLine1: "Main Road",
      city: "Lucknow",
      state: "Uttar Pradesh",
      postalCode: "226001",
    });
    expect(address.isDefault).toBe(true);
    const otherAddress = await customer.saveAddress(db, first.customer.id, undefined, {
      recipientName: "Two",
      addressLine1: "Second Road",
      city: "Lucknow",
      state: "Uttar Pradesh",
      postalCode: "226002",
      isDefault: true,
    });
    expect(
      (await customer.listAddresses(db, first.customer.id)).filter((item) => item.isDefault),
    ).toEqual([expect.objectContaining({ id: otherAddress.id })]);
    await customer.deleteAddress(db, first.customer.id, otherAddress.id);
    expect(
      (await customer.listAddresses(db, first.customer.id)).filter((item) => item.isDefault),
    ).toEqual([expect.objectContaining({ id: address.id })]);
    await expect(
      customer.saveAddress(db, second.customer.id, address.id, { label: "Other" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await customer.listAddresses(db, second.customer.id)).toHaveLength(0);
    await customer.updateProfile(db, first.customer.id, { fullName: "Customer One" });
    expect((await customer.getProfile(db, first.customer.id)).fullName).toBe("Customer One");
    await db.customerOtpChallenge.updateMany({
      where: { normalizedPhone: phones[0] },
      data: { createdAt: new Date(Date.now() - 61000) },
    });
    await customer.requestOtp(db, { phone: phones[0].slice(3) });
    const again = await customer.verifyOtp(db, { phone: phones[0].slice(3), code: otp });
    expect(again.customer.id).toBe(first.customer.id);
  });
  it("maps serviceability to a zone and restricts management", async () => {
    const zone = await db.zone.create({ data: { code: zoneCode, name: zoneCode } });
    zoneId = zone.id;
    await expect(
      customer.saveServiceArea(
        db,
        adminId,
        undefined,
        {
          zoneId,
          postalCode,
          customerArrangedCourierAvailable: true,
          bostaurusPickupAvailable: false,
        },
        zoneCode,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      customer.saveServiceArea(
        db,
        labId,
        undefined,
        {
          zoneId,
          postalCode,
          customerArrangedCourierAvailable: true,
          bostaurusPickupAvailable: false,
        },
        zoneCode,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    const area = await customer.saveServiceArea(
      db,
      superId,
      undefined,
      {
        zoneId,
        postalCode,
        customerArrangedCourierAvailable: true,
        bostaurusPickupAvailable: false,
      },
      zoneCode,
    );
    areaIds.push(area.id);
    expect(await customer.serviceability(db, postalCode)).toMatchObject({
      serviceable: true,
      zone: { code: zoneCode },
      logistics: { customerArrangedCourier: true, bostaurusPickup: false },
    });
    await customer.saveServiceArea(
      db,
      superId,
      area.id,
      {
        zoneId,
        postalCode,
        isActive: false,
        customerArrangedCourierAvailable: true,
        bostaurusPickupAvailable: false,
      },
      zoneCode,
    );
    expect(await customer.serviceability(db, postalCode)).toEqual({ serviceable: false });
  });
});
