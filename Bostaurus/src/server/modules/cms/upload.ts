import "server-only";
import { createHash } from "node:crypto";
import { AppError } from "@/server/api/errors";
import { validateCatalogueImage } from "@/contracts/catalogue-image";

export async function uploadCmsImage(file: File, folderName = "bostaurus/cms") {
  try {
    validateCatalogueImage(file);
  } catch (error) {
    throw new AppError("VALIDATION_ERROR", {
      image: [error instanceof Error ? error.message : "Choose a valid image."],
    });
  }
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = Buffer.from(bytes.subarray(0, 8)).equals(
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  );
  const webp =
    Buffer.from(bytes.subarray(0, 4)).toString() === "RIFF" &&
    Buffer.from(bytes.subarray(8, 12)).toString() === "WEBP";
  if (
    !(
      (file.type === "image/jpeg" && jpeg) ||
      (file.type === "image/png" && png) ||
      (file.type === "image/webp" && webp)
    )
  ) {
    throw new AppError("VALIDATION_ERROR", {
      image: ["The file contents must match a JPG, PNG, or WebP image."],
    });
  }
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const secret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (!cloudName || !apiKey || !secret) throw new AppError("SERVICE_UNAVAILABLE");

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = createHash("sha1")
    .update(`folder=${folderName}&timestamp=${timestamp}${secret}`)
    .digest("hex");
  const body = new FormData();
  body.set("file", file);
  body.set("api_key", apiKey);
  body.set("timestamp", timestamp);
  body.set("folder", folderName);
  body.set("signature", signature);
  try {
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
      {
        method: "POST",
        body,
        signal: AbortSignal.timeout(20000),
      },
    );
    if (!response.ok) throw new AppError("SERVICE_UNAVAILABLE");
    const result = (await response.json()) as { secure_url?: unknown; public_id?: unknown };
    if (typeof result.secure_url !== "string" || typeof result.public_id !== "string") {
      throw new AppError("SERVICE_UNAVAILABLE");
    }
    return { imageUrl: result.secure_url, imagePublicId: result.public_id };
  } catch {
    throw new AppError("SERVICE_UNAVAILABLE");
  }
}
