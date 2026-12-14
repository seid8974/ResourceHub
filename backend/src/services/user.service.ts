import { prisma } from "../config/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import type {
  MemberListQuery,
  MemberPreferencesPatch,
  UpdateProfileInput,
} from "../schemas/user.schema.js";

// 
export class MemberServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "MemberServiceError";
  }
}

const memberResourceSelect = {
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

function serializeResource<T extends {
  sizeBytes: bigint | null;
  tags: { tag: { id: string; name: string } }[];
  _count: { downloads: number };
}>(
  resource: T,
) {
  return {
    ...resource,
    sizeBytes: resource.sizeBytes?.toString() ?? null,
    tags: resource.tags.map((entry) => entry.tag),
    downloads: resource._count.downloads,
  };
}

function pagination(page: number, limit: number, total: number) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}


export async function getMemberProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      role: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  if (!user) throw new MemberServiceError("Member account not found.", 404);
  return user;
}

const emptyPreferences = {
  collections: [],
  customTags: [],
  addedDates: {},
  tagColors: {},
};

export async function getMemberPreferences(userId: string) {
  const preference = await prisma.memberPreference.findUnique({
    where: { userId },
    select: { data: true },
  });
  return preference?.data ?? emptyPreferences;
}

export async function updateMemberPreferences(
  userId: string,
  patch: MemberPreferencesPatch,
) {
  const existing = await getMemberPreferences(userId);
  const current = typeof existing === "object" && existing !== null && !Array.isArray(existing)
    ? existing as Record<string, unknown>
    : emptyPreferences;
  const data = { ...current, ...patch };
  const preference = await prisma.memberPreference.upsert({
    where: { userId },
    create: { userId, data: data as Prisma.InputJsonValue },
    update: { data: data as Prisma.InputJsonValue },
    select: { data: true },
  });
  return preference.data;
}

export async function updateMemberProfile(
  userId: string,
  input: UpdateProfileInput,
) {
  try {
    return await prisma.user.update({
      where: { id: userId },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.image !== undefined && { image: input.image }),
      },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? error.code
        : undefined;
    if (code === "P2025") {
      throw new MemberServiceError("Member account not found.", 404);
    }
    throw error;
  }
}

export async function getMyUploads(userId: string, query: MemberListQuery) {
  const where = { ownerId: userId };
  const [resources, total] = await Promise.all([
    prisma.resource.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      select: memberResourceSelect,
    }),
    prisma.resource.count({ where }),
  ]);
  return {
    items: resources.map(serializeResource),
    pagination: pagination(query.page, query.limit, total),
  };
}

export async function getMyUpload(userId: string, resourceId: string) {
  const resource = await prisma.resource.findFirst({
    where: { id: resourceId, ownerId: userId },
    select: memberResourceSelect,
  });
  if (!resource) throw new MemberServiceError("Your upload was not found.", 404);
  return serializeResource(resource);
}

export async function getMyFavorites(userId: string, query: MemberListQuery) {
  const where = { userId, resource: { status: "PUBLISHED" as const } };
  const [favorites, total] = await Promise.all([
    prisma.favorite.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      select: {
        id: true,
        createdAt: true,
        resource: { select: memberResourceSelect },
      },
    }),
    prisma.favorite.count({ where }),
  ]);
  return {
    items: favorites.map((favorite) => ({
      ...favorite,
      resource: serializeResource(favorite.resource),
    })),
    pagination: pagination(query.page, query.limit, total),
  };
}

export async function getFavoriteStatus(userId: string, resourceId: string) {
  const favorite = await prisma.favorite.findUnique({
    where: { userId_resourceId: { userId, resourceId } },
    select: { id: true },
  });
  return { isFavorite: Boolean(favorite) };
}

export async function addFavorite(userId: string, resourceId: string) {
  const resource = await prisma.resource.findFirst({
    where: { id: resourceId, status: "PUBLISHED" },
    select: { id: true },
  });
  if (!resource) {
    throw new MemberServiceError("Published resource not found.", 404);
  }

  const favorite = await prisma.favorite.upsert({
    where: { userId_resourceId: { userId, resourceId } },
    update: {},
    create: { userId, resourceId },
    select: {
      id: true,
      createdAt: true,
      resource: { select: memberResourceSelect },
    },
  });
  return {
    ...favorite,
    resource: serializeResource(favorite.resource),
  };
}

export async function removeFavorite(userId: string, resourceId: string) {
  await prisma.favorite.deleteMany({ where: { userId, resourceId } });
}

export async function getMyDownloads(userId: string, query: MemberListQuery) {
  const where = { userId };
  const [downloads, total] = await Promise.all([
    prisma.download.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      select: {
        id: true,
        createdAt: true,
        resource: { select: memberResourceSelect },
      },
    }),
    prisma.download.count({ where }),
  ]);
  return {
    items: downloads.map((download) => ({
      ...download,
      resource: serializeResource(download.resource),
    })),
    pagination: pagination(query.page, query.limit, total),
  };
}

export async function trackPublishedLinkOpen(
  userId: string,
  resourceId: string,
) {
  const resource = await prisma.resource.findFirst({
    where: { id: resourceId, status: "PUBLISHED", type: "LINK" },
    select: { id: true, externalUrl: true },
  });
  if (!resource?.externalUrl) {
    throw new MemberServiceError("Published link resource not found.", 404);
  }

  await prisma.download.create({ data: { userId, resourceId } });
  return { resourceId, externalUrl: resource.externalUrl };
}

export async function recordFileDownload(userId: string, resourceId: string) {
  await prisma.download.create({ data: { userId, resourceId } });
}
