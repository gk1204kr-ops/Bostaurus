import { z } from "zod";

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const analyticsQuerySchema = z
  .object({
    dateFrom: dateOnly.optional(),
    dateTo: dateOnly.optional(),
    zoneId: z.string().trim().min(1).max(100).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.dateFrom && value.dateTo) {
      const from = new Date(`${value.dateFrom}T00:00:00.000Z`);
      const to = new Date(`${value.dateTo}T00:00:00.000Z`);
      const days = (to.getTime() - from.getTime()) / 86_400_000;
      if (days < 0 || days > 366)
        context.addIssue({ code: "custom", path: ["dateTo"], message: "Invalid range" });
    }
  });
export type AnalyticsQuery = z.infer<typeof analyticsQuerySchema>;
