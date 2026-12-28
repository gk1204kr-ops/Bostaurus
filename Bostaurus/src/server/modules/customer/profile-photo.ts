import "server-only";
import { createHash } from "node:crypto";
import { AppError } from "@/server/api/errors";

const maxBytes = 3 * 1024 * 1024;
function publicId(userId: string) {
  // One stable asset per customer persists across devices without a schema change.
  return `bostaurus/profiles/${createHash("sha256").update(userId).digest("hex")}`;
}

export function profilePhotoUrl(userId: string, updatedAt?: Date) {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  if (!cloud) return null;
  return `https://res.cloudinary.com/${encodeURIComponent(cloud)}/image/upload/c_fill,w_512,h_512,q_auto,f_auto/${publicId(userId)}?v=${updatedAt?.getTime() ?? 0}`;
}

export async function uploadProfilePhoto(userId: string, file: File) {
  const invalid = () =>
    new AppError("VALIDATION_ERROR", {
      image: ["Choose a JPG, PNG, or WebP photo up to 3 MB"],
    });
  if (file.size < 1 || file.size > maxBytes) throw invalid();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = Buffer.from(bytes.subarray(0, 8)).equals(
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  );
  const webp =
    Buffer.from(bytes.subarray(0, 4)).toString() === "RIFF" &&
    Buffer.from(bytes.subarray(8, 12)).toString() === "WEBP";
  if (!(
    (file.type === "image/jpeg" && jpeg) ||
    (file.type === "image/png" && png) ||
    (file.type === "image/webp" && webp)
  ))
    throw invalid();
  const cloud = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const key = process.env.CLOUDINARY_API_KEY?.trim();
  const secret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (!cloud || !key || !secret) throw new AppError("SERVICE_UNAVAILABLE");
  const parameters = {
    invalidate: "true",
    overwrite: "true",
    public_id: publicId(userId),
    timestamp: String(Math.floor(Date.now() / 1000)),
  };
  const signature = createHash("sha1")
    .update(
      Object.entries(parameters)
        .map(([k, v]) => `${k}=${v}`)
        .join("&") + secret,
    )
    .digest("hex");
  const body = new FormData();
  for (const [key, value] of Object.entries(parameters)) body.set(key, value);
  body.set("file", file);
  body.set("api_key", key);
  body.set("signature", signature);
  try {
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/image/upload`,
      {
        method: "POST",
        body,
        signal: AbortSignal.timeout(20000),
      },
    );
    if (!response.ok) throw new Error("Photo provider unavailable");
    const result = (await response.json()) as { secure_url?: unknown; public_id?: unknown };
    if (result.public_id !== parameters.public_id || typeof result.secure_url !== "string")
      throw new Error("Invalid photo response");
  } catch {
    throw new AppError("SERVICE_UNAVAILABLE");
  }
}
