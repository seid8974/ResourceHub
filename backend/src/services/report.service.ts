import { prisma } from "../config/prisma.js";
import type {
  CreateReportInput,
  ReportListQuery,
  ReviewReportInput,
} from "../schemas/report.schema.js";

export class ReportServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "ReportServiceError";
  }
}

function pagination(page: number, limit: number, total: number) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}

const memberReportSelect = {
  id: true,
  reason: true,
  details: true,
  status: true,
  decisionNotes: true,
  createdAt: true,
  reviewedAt: true,
  resource: {
    select: { id: true, title: true, type: true, status: true },
  },
  reviewer: { select: { id: true, name: true } },
} as const;

export async function submitResourceReport(
  reporterId: string,
  input: CreateReportInput,
) {
  const resource = await prisma.resource.findFirst({
    where: { id: input.resourceId, status: "PUBLISHED" },
    select: { id: true, ownerId: true },
  });
  if (!resource) {
    throw new ReportServiceError("Published resource not found.", 404);
  }
  if (resource.ownerId === reporterId) {
    throw new ReportServiceError("You cannot report your own resource.", 403);
  }

  const existing = await prisma.report.findFirst({
    where: {
      resourceId: input.resourceId,
      reporterId,
      status: "PENDING",
    },
    select: { id: true },
  });
  if (existing) {
    throw new ReportServiceError(
      "You already have a pending report for this resource.",
      409,
    );
  }

  return prisma.report.create({
    data: {
      resourceId: input.resourceId,
      reporterId,
      reason: input.reason,
      details: input.details?.trim() || null,
    },
    select: memberReportSelect,
  });
}

export async function getMemberReports(
  reporterId: string,
  query: Pick<ReportListQuery, "page" | "limit">,
) {
  const where = { reporterId };
  const [reports, total] = await Promise.all([
    prisma.report.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      select: memberReportSelect,
    }),
    prisma.report.count({ where }),
  ]);
  return {
    items: reports,
    pagination: pagination(query.page, query.limit, total),
  };
}

export async function getModerationQueue(query: ReportListQuery) {
  const where = { status: query.status };
  const [reports, total] = await Promise.all([
    prisma.report.findMany({
      where,
      orderBy: { createdAt: "asc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      select: {
        id: true,
        reason: true,
        details: true,
        status: true,
        decisionNotes: true,
        createdAt: true,
        reviewedAt: true,
        reporter: { select: { id: true, name: true } },
        reviewer: { select: { id: true, name: true } },
        resource: {
          select: {
            id: true,
            title: true,
            type: true,
            status: true,
            category: { select: { id: true, name: true } },
          },
        },
      },
    }),
    prisma.report.count({ where }),
  ]);
  return {
    items: reports,
    pagination: pagination(query.page, query.limit, total),
  };
}

export async function decideReport(
  reportId: string,
  reviewerId: string,
  input: ReviewReportInput,
) {
  return prisma.$transaction(async (transaction) => {
    const report = await transaction.report.findUnique({
      where: { id: reportId },
      select: { id: true, status: true, resourceId: true },
    });
    if (!report) throw new ReportServiceError("Report not found.", 404);
    if (report.status !== "PENDING") {
      throw new ReportServiceError("This report has already been decided.", 409);
    }

    const updated = await transaction.report.updateMany({
      where: { id: reportId, status: "PENDING" },
      data: {
        status: input.status,
        decisionNotes: input.decisionNotes,
        reviewerId,
        reviewedAt: new Date(),
      },
    });
    if (updated.count === 0) {
      throw new ReportServiceError("This report has already been decided.", 409);
    }

    await transaction.auditLog.create({
      data: {
        actorId: reviewerId,
        action: `REPORT_${input.status}`,
        targetType: "REPORT",
        targetId: reportId,
        metadata: {
          resourceId: report.resourceId,
          decisionNotes: input.decisionNotes,
        },
      },
    });

    return transaction.report.findUniqueOrThrow({
      where: { id: reportId },
      select: memberReportSelect,
    });
  });
}
