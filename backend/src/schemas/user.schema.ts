import { z } from "zod";

const safeImageUrl = z
  .url("Enter a valid image URL.")
  .refine((value) => {
    try {
      const protocol = new URL(value).protocol;
      return protocol === "http:" || protocol === "https:";
    } catch {
      return false;
    }
  }, "Image URLs must use HTTP or HTTPS.")
  .nullable();

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    image: safeImageUrl.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide a name or image to update.",
  });

export const memberListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export const memberResourceIdSchema = z.string().trim().min(1).max(64);

const collectionSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().trim().min(1).max(80),
  resourceIds: z.array(z.string().min(1).max(64)).max(5000),
}).strict();
const customTagSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().trim().min(1).max(40),
  resourceIds: z.array(z.string().min(1).max(64)).max(5000),
}).strict();
const dateMapSchema = z.record(z.string().max(64), z.string().datetime()).refine((value) => Object.keys(value).length <= 5000);
const colorMapSchema = z.record(z.string().max(100), z.string().regex(/^#[\da-fA-F]{6}$/)).refine((value) => Object.keys(value).length <= 500);

export const memberPreferencesPatchSchema = z.object({
  collections: z.array(collectionSchema).max(200).optional(),
  customTags: z.array(customTagSchema).max(500).optional(),
  addedDates: dateMapSchema.optional(),
  tagColors: colorMapSchema.optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: "Provide at least one preference value to update.",
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type MemberListQuery = z.infer<typeof memberListQuerySchema>;
export type MemberPreferencesPatch = z.infer<typeof memberPreferencesPatchSchema>;
