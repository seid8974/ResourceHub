import { z } from "zod";

export const adminUserIdSchema = z.string().trim().min(1).max(64);

export const adminUsersQuerySchema = z
  .object({
    q: z.string().trim().max(120).optional(),
    role: z.enum(["USER", "MODERATOR", "ADMIN"]).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export const updateUserRoleSchema = z
  .object({ role: z.enum(["USER", "MODERATOR", "ADMIN"]) })
  .strict();

export const updateUserBanSchema = z
  .object({
    banned: z.boolean(),
    reason: z.string().trim().min(3).max(500).optional(),
    expiresInHours: z.number().int().min(1).max(24 * 365).optional(),
  })
  .strict()
  .refine((value) => !value.banned || Boolean(value.reason), {
    message: "A reason is required when banning a user.",
    path: ["reason"],
  });

export type AdminUsersQuery = z.infer<typeof adminUsersQuerySchema>;
export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;
export type UpdateUserBanInput = z.infer<typeof updateUserBanSchema>;
