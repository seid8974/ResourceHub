import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  type GetObjectCommandOutput,
} from "@aws-sdk/client-s3";
import { fileTypeFromBuffer } from "file-type";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { prisma } from "../config/prisma.js";
import { getR2Storage } from "../config/r2.js";
import {
  MalwareScanError,
  scanFileForMalware,
} from "./malware-scan.service.js";
import type {
  CreateResourceInput,
  ResourceBrowseQuery,
  ResourceStatusInput,
  UpdateResourceInput,
} from "../schemas/resource.schema.js";

const allowedFileTypes: Record<string, string> = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".zip": "application/zip",
};

export class ResourceServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "ResourceServiceError";
  }
}

const publicResourceSelect = {
  id: true,
  title: true,
  description: true,
  type: true,
  status: true,
  externalUrl: true,
  originalFileName: true,
  mimeType: true,
  sizeBytes: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
  category: { select: { id: true, name: true } },
  owner: { select: { id: true, name: true } },
  tags: { select: { tag: { select: { id: true, name: true } } } },
  _count: { select: { downloads: true } },
} as const;

function rethrowResourceError(error: unknown): never {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? error.code
      : undefined;

  if (code === "P2025") {
    throw new ResourceServiceError("Resource not found.", 404);
  }
  if (code === "P2003") {
    throw new ResourceServiceError(
      "The selected category is unavailable.",
      400,
    );
  }
  throw error;
}

async function ensureActiveCategory(categoryId: string): Promise<void> {
  const category = await prisma.category.findFirst({
    where: { id: categoryId, isActive: true },
    select: { id: true },
  });

  if (!category) {
    throw new ResourceServiceError(
      "The selected category is unavailable.",
      400,
    );
  }
}

export async function browsePublishedResources(query: ResourceBrowseQuery) {
  const publishedAt = {
    ...(query.from && { gte: new Date(`${query.from}T00:00:00.000Z`) }),
    ...(query.to && { lte: new Date(`${query.to}T23:59:59.999Z`) }),
  };
  const where = {
    status: "PUBLISHED" as const,
    ...(query.categoryId && { categoryId: query.categoryId }),
    ...(query.tagId && { tags: { some: { tagId: query.tagId } } }),
    ...(query.type && { type: query.type }),
    ...(Object.keys(publishedAt).length > 0 && { publishedAt }),
    ...(query.q && {
      OR: [
        { title: { contains: query.q, mode: "insensitive" as const } },
        { description: { contains: query.q, mode: "insensitive" as const } },
      ],
    }),
  };

  const ordinaryOrderBy = {
    latest: { publishedAt: "desc" as const },
    oldest: { publishedAt: "asc" as const },
    title_asc: { title: "asc" as const },
    title_desc: { title: "desc" as const },
  } as const;
  const orderBy = query.sort === "most_downloaded"
    ? [{ downloads: { _count: "desc" as const } }, { publishedAt: "desc" as const }]
    : ordinaryOrderBy[query.sort];
  const skip = (query.page - 1) * query.limit;

  const [resources, total] = await Promise.all([
    prisma.resource.findMany({
      where,
      orderBy,
      skip,
      take: query.limit,
      select: publicResourceSelect,
    }),
    prisma.resource.count({ where }),
  ]);

  return {
    items: resources.map(serializeResource),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export async function browsePendingResources(limit: number) {
  const where = { status: "PENDING" as const };
  const [resources, total] = await Promise.all([
    prisma.resource.findMany({
      where,
      orderBy: { createdAt: "asc" },
      take: limit,
      select: publicResourceSelect,
    }),
    prisma.resource.count({ where }),
  ]);

  return {
    items: resources.map(serializeResource),
    pagination: {
      page: 1,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

async function resolveTagIds(names: string[] | undefined): Promise<string[]> {
  if (!names?.length) return [];

  const tags = await prisma.tag.findMany({
    where: { name: { in: names, mode: "insensitive" } },
    select: { id: true, name: true },
  });
  const found = new Set(tags.map((tag) => tag.name.toLowerCase()));
  const missing = names.filter((name) => !found.has(name.toLowerCase()));
  if (missing.length) {
    throw new ResourceServiceError(
      `Unknown tag${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}.`,
      400,
    );
  }
  return tags.map((tag) => tag.id);
}

export async function getPublishedResource(id: string) {
  const resource = await prisma.resource.findFirst({
    where: { id, status: "PUBLISHED" },
    select: publicResourceSelect,
  });

  if (!resource) throw new ResourceServiceError("Resource not found.", 404);
  return serializeResource(resource);
}

export async function submitResource(
  ownerId: string,
  input: CreateResourceInput,
) {
  try {
    await ensureActiveCategory(input.categoryId);
    const tagIds = await resolveTagIds(input.tags);
    const resource = await prisma.resource.create({
      data: {
        title: input.title,
        description: input.description,
        type: input.type,
        externalUrl: input.externalUrl,
        categoryId: input.categoryId,
        ownerId,
        status: "PENDING",
        tags: {
          create: tagIds.map((tagId) => ({ tag: { connect: { id: tagId } } })),
        },
      },
      select: publicResourceSelect,
    });
    return serializeResource(resource);
  } catch (error) {
    rethrowResourceError(error);
  }
}

export async function submitFileResource(
  ownerId: string,
  input: { title: string; description: string; categoryId: string; tags?: string[] },
  file: Express.Multer.File,
) {
  await ensureActiveCategory(input.categoryId);
  const tagIds = await resolveTagIds(input.tags);

  const extension = path.extname(file.originalname).toLowerCase();
  const expectedMime = allowedFileTypes[extension];
  const detectedType = await fileTypeFromBuffer(file.buffer);
  if (
    !expectedMime ||
    file.mimetype !== expectedMime ||
    detectedType?.mime !== expectedMime
  ) {
    throw new ResourceServiceError(
      "The file contents do not match a supported file type.",
      400,
    );
  }

  // Scan before contacting storage or creating a database record. Fail closed
  // when ClamAV is unavailable so unscanned files cannot enter the library.
  try {
    await scanFileForMalware(file.buffer);
  } catch (error) {
    if (error instanceof MalwareScanError) {
      throw new ResourceServiceError(error.message, error.statusCode);
    }
    throw error;
  }

  let storage: ReturnType<typeof getR2Storage>;
  try {
    storage = getR2Storage();
  } catch {
    throw new ResourceServiceError("File storage is not configured.", 503);
  }

  const objectKey = `resources/${ownerId}/${randomUUID()}${extension}`;
  const originalFileName = path
    .basename(file.originalname.replaceAll("\\", "/"))
    .replace(/[\u0000-\u001f\u007f]/g, "_")
    .slice(0, 180);

  try {
    await storage.client.send(
      new PutObjectCommand({
        Bucket: storage.bucket,
        Key: objectKey,
        Body: file.buffer,
        ContentLength: file.size,
        ContentType: expectedMime,
        CacheControl: "private, no-store",
      }),
    );
  } catch (error) {
    console.error("R2 upload failed", error);
    throw new ResourceServiceError("File storage is temporarily unavailable.", 503);
  }

  try {
    const resource = await prisma.resource.create({
      data: {
        title: input.title,
        description: input.description,
        type: "FILE",
        categoryId: input.categoryId,
        ownerId,
        objectKey,
        originalFileName,
        mimeType: expectedMime,
        sizeBytes: BigInt(file.size),
        status: "PENDING",
        tags: {
          create: tagIds.map((tagId) => ({ tag: { connect: { id: tagId } } })),
        },
      },
      select: publicResourceSelect,
    });
    return serializeResource(resource);
  } catch (error) {
    try {
      await storage.client.send(
        new DeleteObjectCommand({ Bucket: storage.bucket, Key: objectKey }),
      );
    } catch (cleanupError) {
      console.error("Could not remove uploaded file after database failure", cleanupError);
    }
    rethrowResourceError(error);
  }
}

export async function editOwnedResource(
  id: string,
  ownerId: string,
  input: UpdateResourceInput,
) {
  try {
    const existing = await prisma.resource.findFirst({
      where: { id, ownerId },
      select: { type: true },
    });
    if (!existing) {
      throw new ResourceServiceError(
        "Resource not found or not owned by you.",
        404,
      );
    }
    if (existing.type === "FILE" && input.externalUrl !== undefined) {
      throw new ResourceServiceError(
        "The URL field can only be changed on link resources.",
        400,
      );
    }

    if (input.categoryId) await ensureActiveCategory(input.categoryId);
    const tagIds = input.tags === undefined ? undefined : await resolveTagIds(input.tags);

    const resource = await prisma.$transaction(async (transaction) => {
      const updated = await transaction.resource.updateMany({
        where: { id, ownerId },
        data: {
          ...(input.title !== undefined && { title: input.title }),
          ...(input.description !== undefined && {
            description: input.description,
          }),
          ...(input.categoryId !== undefined && { categoryId: input.categoryId }),
          ...(input.externalUrl !== undefined && {
            externalUrl: input.externalUrl,
          }),
          // Owner edits return the resource to moderation before it is public again.
          status: "PENDING",
          publishedAt: null,
        },
      });
      if (updated.count > 0 && tagIds !== undefined) {
        await transaction.resourceTag.deleteMany({ where: { resourceId: id } });
        if (tagIds.length > 0) {
          await transaction.resourceTag.createMany({
            data: tagIds.map((tagId) => ({ resourceId: id, tagId })),
          });
        }
      }
      return updated;
    });

    if (resource.count === 0) {
      throw new ResourceServiceError(
        "Resource not found or not owned by you.",
        404,
      );
    }

    return getOwnedResource(id, ownerId);
  } catch (error) {
    rethrowResourceError(error);
  }
}

async function getOwnedResource(id: string, ownerId: string) {
  const resource = await prisma.resource.findFirst({
    where: { id, ownerId },
    select: publicResourceSelect,
  });
  if (!resource) throw new ResourceServiceError("Resource not found.", 404);
  return serializeResource(resource);
}

export async function deleteOwnedResource(id: string, ownerId: string) {
  const existing = await prisma.resource.findFirst({
    where: { id, ownerId },
    select: { objectKey: true },
  });
  if (!existing) {
    throw new ResourceServiceError(
      "Resource not found or not owned by you.",
      404,
    );
  }

  const result = await prisma.resource.deleteMany({ where: { id, ownerId } });
  if (result.count === 0) {
    throw new ResourceServiceError(
      "Resource not found or not owned by you.",
      404,
    );
  }

  if (existing.objectKey) {
    try {
      const storage = getR2Storage();
      await storage.client.send(
        new DeleteObjectCommand({
          Bucket: storage.bucket,
          Key: existing.objectKey,
        }),
      );
    } catch (error) {
      // The resource is removed from the API; this log identifies an orphaned object for cleanup.
      console.error("Could not remove deleted resource from R2", error);
    }
  }
}

export async function openPublishedFile(id: string): Promise<{
  body: NonNullable<GetObjectCommandOutput["Body"]>;
  fileName: string;
  mimeType: string;
  sizeBytes: bigint | null;
}> {
  const resource = await prisma.resource.findFirst({
    where: { id, status: "PUBLISHED", type: "FILE" },
    select: { objectKey: true, originalFileName: true, mimeType: true, sizeBytes: true },
  });

  if (!resource?.objectKey || !resource.originalFileName || !resource.mimeType) {
    throw new ResourceServiceError("Published file not found.", 404);
  }

  let storage: ReturnType<typeof getR2Storage>;
  try {
    storage = getR2Storage();
  } catch {
    throw new ResourceServiceError("File storage is not configured.", 503);
  }

  try {
    const result = await storage.client.send(
      new GetObjectCommand({ Bucket: storage.bucket, Key: resource.objectKey }),
    );
    if (!result.Body) throw new Error("R2 returned an empty file body.");

    return {
      body: result.Body,
      fileName: resource.originalFileName,
      mimeType: resource.mimeType,
      sizeBytes: resource.sizeBytes,
    };
  } catch (error) {
    console.error("R2 download failed", error);
    throw new ResourceServiceError("The stored file is temporarily unavailable.", 503);
  }
}

export async function changeResourceStatus(
  id: string,
  actorId: string,
  input: ResourceStatusInput,
) {
  try {
    const resource = await prisma.$transaction(async (transaction) => {
      const existing = await transaction.resource.findUnique({
        where: { id },
        select: { status: true },
      });
      if (!existing) throw new ResourceServiceError("Resource not found.", 404);

      const updated = await transaction.resource.update({
        where: { id },
        data: {
          status: input.status,
          publishedAt: input.status === "PUBLISHED" ? new Date() : null,
        },
        select: publicResourceSelect,
      });
      await transaction.auditLog.create({
        data: {
          actorId,
          action: `RESOURCE_${input.status}`,
          targetType: "RESOURCE",
          targetId: id,
          metadata: {
            previousStatus: existing.status,
            newStatus: input.status,
            decisionNotes: input.decisionNotes,
          },
        },
      });
      return updated;
    });
    return serializeResource(resource);
  } catch (error) {
    rethrowResourceError(error);
  }
}

function serializeResource<
  T extends {
    sizeBytes: bigint | null;
    tags: { tag: { id: string; name: string } }[];
    _count: { downloads: number };
  },
>(resource: T) {
  return {
    ...resource,
    sizeBytes: resource.sizeBytes?.toString() ?? null,
    tags: resource.tags.map((entry) => entry.tag),
    downloads: resource._count.downloads,
  };
}
