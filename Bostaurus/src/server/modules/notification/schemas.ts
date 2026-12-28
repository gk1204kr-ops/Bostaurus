import { z } from "zod";

export const deviceRegistrationSchema = z
  .object({
    token: z.string().trim().min(20).max(4096),
    platform: z.enum(["ANDROID", "IOS"]),
  })
  .strict();

export const notificationPageSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
    unreadOnly: z
      .enum(["true", "false"])
      .optional()
      .transform((value) => value === "true"),
  })
  .strict();
