import type { RequestHandler } from "express";
import {
  createReportSchema,
  reportIdSchema,
  reportListQuerySchema,
  reviewReportSchema,
} from "../schemas/report.schema.js";
import {
  decideReport,
  getMemberReports,
  getModerationQueue,
  ReportServiceError,
  submitResourceReport,
} from "../services/report.service.js";
import { memberListQuerySchema } from "../schemas/user.schema.js";

function sendReportError(
  error: unknown,
  res: Parameters<RequestHandler>[1],
  operation: string,
): void {
  if (error instanceof ReportServiceError) {
    res
      .status(error.statusCode)
      .json({ success: false, message: error.message });
    return;
  }

  console.error(`Report ${operation} failed`, error);
  res.status(500).json({
    success: false,
    message: `Unable to ${operation}. Please try again later.`,
  });
}

function sendValidationError(
  res: Parameters<RequestHandler>[1],
  message: string,
  issues: Array<{ path: PropertyKey[]; message: string }>,
): void {
  res.status(400).json({
    success: false,
    message,
    errors: issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    })),
  });
}

// GET route for fetching the authenticated user's reports
export const postResourceReport: RequestHandler = async (req, res) => {
  const parsed = createReportSchema.safeParse(req.body);
  if (!parsed.success) {
    sendValidationError(res, "Invalid report data.", parsed.error.issues);
    return;
  }

  try {
    const report = await submitResourceReport(
      res.locals.auth.user.id,
      parsed.data,
    );
    res.status(201).json({
      success: true,
      message: "Report submitted for moderator review.",
      data: report,
    });
  } catch (error) {
    sendReportError(error, res, "submit");
  }
};

// GET route for fetching the authenticated user's reports
export const getMyReportsController: RequestHandler = async (req, res) => {
  const parsed = memberListQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    sendValidationError(res, "Invalid pagination values.", parsed.error.issues);
    return;
  }

  try {
    const result = await getMemberReports(res.locals.auth.user.id, parsed.data);
    res.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    sendReportError(error, res, "load reports");
  }
};

// GET route for fetching the moderation queue (requires specific permission)
export const getReportReviewQueue: RequestHandler = async (req, res) => {
  const parsed = reportListQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    sendValidationError(
      res,
      "Invalid review queue filters.",
      parsed.error.issues,
    );
    return;
  }

  try {
    const result = await getModerationQueue(parsed.data);
    res.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    sendReportError(error, res, "load the moderation queue");
  }
};

// PATCH route for updating the decision on a specific report (requires specific permission)
export const patchReportDecision: RequestHandler = async (req, res) => {
  const id = reportIdSchema.safeParse(req.params.id);
  if (!id.success) {
    res.status(400).json({ success: false, message: "Invalid report ID." });
    return;
  }

  const parsed = reviewReportSchema.safeParse(req.body);
  if (!parsed.success) {
    sendValidationError(
      res,
      "Invalid moderation decision.",
      parsed.error.issues,
    );
    return;
  }

  try {
    const report = await decideReport(
      id.data,
      res.locals.auth.user.id,
      parsed.data,
    );
    res.json({ success: true, data: report });
  } catch (error) {
    sendReportError(error, res, "record the moderation decision");
  }
};
