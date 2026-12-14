import { z } from "zod";

const httpUrl = z.url("Enter a valid resource URL.").refine((value) => {
  try {
    const protocol = new URL(value).protocol;
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}, "Resource URLs must use HTTP or HTTPS.");

const editableResourceFields = {
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(1).max(10_000),
  categoryId: z.string().trim().min(1).max(64),
  tags: z
    .array(z.string().trim().min(1).max(30))
    .max(10)
    .refine((tags) => new Set(tags.map((tag) => tag.toLowerCase())).size === tags.length, {
      message: "Tags must be unique.",
    })
    .optional(),
  externalUrl: httpUrl,
};

export const createFileResourceSchema = z
  .object({
    title: editableResourceFields.title,
    description: editableResourceFields.description,
    categoryId: editableResourceFields.categoryId,
    tags: editableResourceFields.tags,
  })
  .strict();

// File uploads are handled with the storage workflow; this API currently accepts external links.
export const createResourceSchema = z
  .object({
    ...editableResourceFields,
    type: z.literal("LINK"),
  })
  .strict();

export const updateResourceSchema = z
  .object(editableResourceFields)
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one resource field to update.",
  });

export const resourceIdSchema = z.string().trim().min(1).max(64);

export const resourceStatusSchema = z
  .object({
    status: z.enum(["PUBLISHED", "HIDDEN", "REJECTED"]),
    decisionNotes: z.string().trim().min(3).max(2000),
  })
  .strict();

export const resourceBrowseQuerySchema = z
  .object({
    q: z.string().trim().max(120).optional(),
    categoryId: z.string().trim().min(1).max(64).optional(),
    tagId: z.string().trim().min(1).max(64).optional(),
    type: z.enum(["FILE", "LINK"]).optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    sort: z
      .enum(["latest", "oldest", "most_downloaded", "title_asc", "title_desc"])
      .default("latest"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict()
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: "The start date must be on or before the end date.",
    path: ["to"],
  });

export const moderationQueueQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(50).default(50),
  })
  .strict();

export type CreateResourceInput = z.infer<typeof createResourceSchema>;
export type UpdateResourceInput = z.infer<typeof updateResourceSchema>;
export type ResourceBrowseQuery = z.infer<typeof resourceBrowseQuerySchema>;
export type ResourceStatusInput = z.infer<typeof resourceStatusSchema>;
