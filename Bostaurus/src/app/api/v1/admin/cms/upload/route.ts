import { apiSuccess } from "@/server/api/response";
import { protectedRoute } from "@/server/auth/http";
import { AppError } from "@/server/api/errors";
import { uploadCmsImage } from "@/server/modules/cms/upload";
import { catalogueImageMaxBytes } from "@/contracts/catalogue-image";

export const POST = protectedRoute(
  "/api/v1/admin/cms/upload",
  "CMS:MANAGE",
  async (request) => {
    if (Number(request.headers.get("content-length")) > catalogueImageMaxBytes + 65536) {
      throw new AppError("VALIDATION_ERROR", { image: ["Choose an image up to 3 MB."] });
    }
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new AppError("VALIDATION_ERROR", {
        image: ["Send the image as a multipart form upload."],
      });
    }
    const image = form.get("image");
    if (!(image instanceof File)) {
      throw new AppError("VALIDATION_ERROR", { image: ["Select an image to upload."] });
    }
    return apiSuccess(await uploadCmsImage(image), { status: 201 });
  },
);
