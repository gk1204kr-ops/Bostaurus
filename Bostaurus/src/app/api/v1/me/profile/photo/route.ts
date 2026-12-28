import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { AppError } from "@/server/api/errors";
import { requireCustomer } from "@/server/auth/customer";
import { getPrisma } from "@/server/db/prisma";
import { customerDto } from "@/server/modules/customer/service";
import { uploadProfilePhoto } from "@/server/modules/customer/profile-photo";
import { enforceRateLimit } from "@/server/security/rate-limit";

export const POST = withApiHandler("/api/v1/me/profile/photo", async (request, requestId) => {
  const db = getPrisma();
  const customer = await requireCustomer(db, request);
  await enforceRateLimit(db, "customer-profile-photo", customer.id, 10, 60 * 60);
  if (Number(request.headers.get("content-length")) > 3 * 1024 * 1024 + 65536)
    throw new AppError("VALIDATION_ERROR", { image: ["Photo must be 3 MB or smaller"] });
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data"))
    throw new AppError("VALIDATION_ERROR");
  const chunks: Buffer[] = [];
  let size = 0;
  const reader = request.body?.getReader();
  if (!reader) throw new AppError("VALIDATION_ERROR");
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 3 * 1024 * 1024 + 65536) {
        await reader.cancel();
        throw new AppError("VALIDATION_ERROR", { image: ["Photo must be 3 MB or smaller"] });
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  let form: FormData;
  try {
    form = await new Response(Buffer.concat(chunks), {
      headers: { "content-type": request.headers.get("content-type")! },
    }).formData();
  } catch {
    throw new AppError("VALIDATION_ERROR");
  }
  const image = form.get("image");
  if (!(image instanceof File)) throw new AppError("VALIDATION_ERROR");
  await uploadProfilePhoto(customer.id, image);
  await db.$transaction([
    db.customerProfile.update({ where: { userId: customer.id }, data: { updatedAt: new Date() } }),
    db.auditLog.create({
      data: {
        actorUserId: customer.id,
        action: "CUSTOMER_PHOTO_UPDATED",
        resourceType: "CustomerProfile",
        resourceId: customer.id,
        requestId,
      },
    }),
  ]);
  return apiSuccess(await customerDto(db, customer.id));
});
