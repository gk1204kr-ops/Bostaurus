import { NextResponse } from "next/server";
import { withApiHandler } from "@/server/api/handler";
import { requireCustomer } from "@/server/auth/customer";
import { readJsonBody } from "@/server/api/body";
import { getPrisma } from "@/server/db/prisma";
import { changeCustomerPassword } from "@/server/modules/customer/service";

export const POST = withApiHandler("/api/v1/me/password", async (request) => {
  const db = getPrisma();
  const customer = await requireCustomer(db, request);
  const body = await readJsonBody(request);
  return NextResponse.json({
    success: true,
    data: await changeCustomerPassword(db, customer.id, body),
  });
});
