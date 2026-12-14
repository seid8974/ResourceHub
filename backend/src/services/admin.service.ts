import { prisma } from "../config/prisma.js";
import type {
  AdminUsersQuery,
  UpdateUserBanInput,
  UpdateUserRoleInput,
} from "../schemas/admin.schema.js";

export class AdminServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "AdminServiceError";
  }
}

function pagination(page: number, limit: number, total: number) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}

export async function listUsers(query: AdminUsersQuery) {
  const where = {
    ...(query.role && { role: query.role }),
    ...(query.q && {
      OR: [
        { name: { contains: query.q, mode: "insensitive" as const } },
        { email: { contains: query.q, mode: "insensitive" as const } },
      ],
    }),
  };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        role: true,
        banned: true,
        banReason: true,
        banExpires: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.user.count({ where }),
  ]);

  return { items: users, pagination: pagination(query.page, query.limit, total) };
}

export async function updateUserRole(
  targetUserId: string,
  actorId: string,
  input: UpdateUserRoleInput,
) {
  return prisma.$transaction(
    async (transaction) => {
      const target = await transaction.user.findUnique({
        where: { id: targetUserId },
        select: { id: true, name: true, email: true, role: true, banned: true },
      });
      if (!target) throw new AdminServiceError("User not found.", 404);
      if (target.role === input.role) return target;
      if (targetUserId === actorId) {
        throw new AdminServiceError("You cannot change your own role.", 403);
      }

      if (target.role === "ADMIN" && input.role !== "ADMIN") {
        const otherActiveAdmins = await transaction.user.count({
          where: {
            role: "ADMIN",
            banned: false,
            id: { not: targetUserId },
          },
        });
        if (!target.banned && otherActiveAdmins === 0) {
          throw new AdminServiceError(
            "The last active administrator cannot be demoted.",
            409,
          );
        }
      }

      const updated = await transaction.user.update({
        where: { id: targetUserId },
        data: { role: input.role },
        select: { id: true, name: true, email: true, role: true, banned: true },
      });
      await transaction.auditLog.create({
        data: {
          actorId,
          action: "USER_ROLE_UPDATED",
          targetType: "USER",
          targetId: targetUserId,
          metadata: { previousRole: target.role, newRole: input.role },
        },
      });
      return updated;
    },
    { isolationLevel: "Serializable" },
  );
}

export async function updateUserBan(
  targetUserId: string,
  actorId: string,
  input: UpdateUserBanInput,
) {
  return prisma.$transaction(
    async (transaction) => {
      const target = await transaction.user.findUnique({
        where: { id: targetUserId },
        select: { id: true, name: true, email: true, role: true, banned: true },
      });
      if (!target) throw new AdminServiceError("User not found.", 404);
      if (targetUserId === actorId) {
        throw new AdminServiceError("You cannot ban your own account.", 403);
      }

      if (input.banned && target.role === "ADMIN" && !target.banned) {
        const otherActiveAdmins = await transaction.user.count({
          where: {
            role: "ADMIN",
            banned: false,
            id: { not: targetUserId },
          },
        });
        if (otherActiveAdmins === 0) {
          throw new AdminServiceError(
            "The last active administrator cannot be banned.",
            409,
          );
        }
      }

      const banExpires =
        input.banned && input.expiresInHours
          ? new Date(Date.now() + input.expiresInHours * 60 * 60 * 1000)
          : null;
      const updated = await transaction.user.update({
        where: { id: targetUserId },
        data: {
          banned: input.banned,
          banReason: input.banned ? input.reason : null,
          banExpires,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          banned: true,
          banReason: true,
          banExpires: true,
        },
      });

      if (input.banned) {
        await transaction.session.deleteMany({ where: { userId: targetUserId } });
      }
      await transaction.auditLog.create({
        data: {
          actorId,
          action: input.banned ? "USER_BANNED" : "USER_UNBANNED",
          targetType: "USER",
          targetId: targetUserId,
          metadata: {
            reason: input.banned ? input.reason : null,
            expiresAt: banExpires?.toISOString() ?? null,
          },
        },
      });
      return updated;
    },
    { isolationLevel: "Serializable" },
  );
}

export async function getPlatformStatistics() {
  const [
    totalUsers,
    usersByRole,
    totalResources,
    resourcesByStatus,
    totalCategories,
    activeCategories,
    totalReports,
    reportsByStatus,
    totalFavorites,
    totalDownloads,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.groupBy({ by: ["role"], _count: { _all: true } }),
    prisma.resource.count(),
    prisma.resource.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.category.count(),
    prisma.category.count({ where: { isActive: true } }),
    prisma.report.count(),
    prisma.report.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.favorite.count(),
    prisma.download.count(),
  ]);

  return {
    users: {
      total: totalUsers,
      byRole: Object.fromEntries(
        usersByRole.map(({ role, _count }) => [role, _count._all]),
      ),
    },
    resources: {
      total: totalResources,
      byStatus: Object.fromEntries(
        resourcesByStatus.map(({ status, _count }) => [status, _count._all]),
      ),
    },
    categories: {
      total: totalCategories,
      active: activeCategories,
      inactive: totalCategories - activeCategories,
    },
    reports: {
      total: totalReports,
      byStatus: Object.fromEntries(
        reportsByStatus.map(({ status, _count }) => [status, _count._all]),
      ),
    },
    favorites: totalFavorites,
    downloads: totalDownloads,
  };
}
