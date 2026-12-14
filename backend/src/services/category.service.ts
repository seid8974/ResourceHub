import { prisma } from "../config/prisma.js";
import type {
  CreateCategoryInput,
  UpdateCategoryInput,
} from "../schemas/category.schema.js";

export class CategoryServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "CategoryServiceError";
  }
}

function rethrowCategoryError(error: unknown): never {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? error.code
      : undefined;

  if (code === "P2002") {
    throw new CategoryServiceError(
      "A category with that name already exists.",
      409,
    );
  }
  if (code === "P2025") {
    throw new CategoryServiceError("Category not found.", 404);
  }
  throw error;
}

export async function listActiveCategories() {
  return prisma.category.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
  });
}

export async function listAdminCategories() {
  return prisma.category.findMany({
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    include: { _count: { select: { resources: true } } },
  });
}

export async function createCategory(input: CreateCategoryInput, actorId: string) {
  try {
    return await prisma.$transaction(async (transaction) => {
      const category = await transaction.category.create({
        data: {
          name: input.name,
          description: input.description || null,
        },
      });
      await transaction.auditLog.create({
        data: {
          actorId,
          action: "CATEGORY_CREATED",
          targetType: "CATEGORY",
          targetId: category.id,
          metadata: { name: category.name },
        },
      });
      return category;
    });
  } catch (error) {
    rethrowCategoryError(error);
  }
}

export async function updateCategory(
  id: string,
  input: UpdateCategoryInput,
  actorId: string,
) {
  try {
    return await prisma.$transaction(async (transaction) => {
      const category = await transaction.category.update({
        where: { id },
        data: {
          ...(input.name !== undefined && { name: input.name }),
          ...(input.description !== undefined && {
            description: input.description || null,
          }),
          ...(input.isActive !== undefined && { isActive: input.isActive }),
        },
      });
      await transaction.auditLog.create({
        data: {
          actorId,
          action: "CATEGORY_UPDATED",
          targetType: "CATEGORY",
          targetId: id,
          metadata: { name: category.name },
        },
      });
      return category;
    });
  } catch (error) {
    rethrowCategoryError(error);
  }
}

export async function deactivateCategory(id: string, actorId: string) {
  try {
    return await prisma.$transaction(async (transaction) => {
      const category = await transaction.category.update({
        where: { id },
        data: { isActive: false },
      });
      await transaction.auditLog.create({
        data: {
          actorId,
          action: "CATEGORY_DEACTIVATED",
          targetType: "CATEGORY",
          targetId: id,
          metadata: { name: category.name },
        },
      });
      return category;
    });
  } catch (error) {
    rethrowCategoryError(error);
  }
}
