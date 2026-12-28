// Leave room for multipart headers below Vercel's default request-body limit.
export const catalogueImageMaxBytes = 3 * 1024 * 1024;
export const catalogueImageTypes = ["image/jpeg", "image/png", "image/webp"];
export const catalogueImageHelp = "Optional JPG, PNG, or WebP up to 3 MB.";

export function validateCatalogueImage(file: Pick<File, "size" | "type">) {
  if (!catalogueImageTypes.includes(file.type) || file.size < 1)
    throw new Error("Choose a valid JPG, PNG, or WebP image.");
  if (file.size > catalogueImageMaxBytes)
    throw new Error("Test image must be 3 MB or smaller. Choose a smaller image.");
}
