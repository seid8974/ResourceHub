import { z } from "zod";

const resourceId = z.string().trim().min(1).max(64);

export const createReportSchema = z
  .object({
    resourceId,
    reason: z.string().trim().min(10).max(1500),
    details: z.string().trim().max(1500).optional(),
  })
  .strict();

export const reviewReportSchema = z
  .object({
    status: z.enum(["REVIEWED", "DISMISSED"]),
    decisionNotes: z.string().trim().min(3).max(2000),
  })
  .strict();

export const reportIdSchema = z.string().trim().min(1).max(64);

export const reportListQuerySchema = z
  .object({
    status: z.enum(["PENDING", "REVIEWED", "DISMISSED"]).default("PENDING"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export type CreateReportInput = z.infer<typeof createReportSchema>;
export type ReviewReportInput = z.infer<typeof reviewReportSchema>;
export type ReportListQuery = z.infer<typeof reportListQuerySchema>;
