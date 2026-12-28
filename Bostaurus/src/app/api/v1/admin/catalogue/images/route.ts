import { apiSuccess } from "@/server/api/response";
import { protectedRoute } from "@/server/auth/http";
import { AppError } from "@/server/api/errors";
import { uploadTestImage } from "@/server/modules/catalogue/cloudinary";
import { catalogueImageMaxBytes } from "@/contracts/catalogue-image";

export const POST = protectedRoute(
  "/api/v1/admin/catalogue/images",
  "CATALOGUE:UPDATE",
  async (request) => {
    if (Number(request.headers.get("content-length")) > catalogueImageMaxBytes + 65536)
      throw new AppError("VALIDATION_ERROR", { image: ["Choose an image up to 3 MB."] });
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new AppError("VALIDATION_ERROR", {
        image: ["Send the image as a multipart form upload."],
      });
    }
    const image = form.get("image");
    if (!(image instanceof File))
      throw new AppError("VALIDATION_ERROR", { image: ["Select an image to upload."] });
    return apiSuccess(await uploadTestImage(image), { status: 201 });
  },
);
