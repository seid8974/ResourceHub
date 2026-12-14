import type { RequestHandler } from "express";
import {
  adminUserIdSchema,
  adminUsersQuerySchema,
  updateUserBanSchema,
  updateUserRoleSchema,
} from "../schemas/admin.schema.js";
import {
  AdminServiceError,
  getPlatformStatistics,
  listUsers,
  updateUserBan,
  updateUserRole,
} from "../services/admin.service.js";

function sendAdminError(
  error: unknown,
  res: Parameters<RequestHandler>[1],
  operation: string,
): void {
  if (error instanceof AdminServiceError) {
    res
      .status(error.statusCode)
      .json({ success: false, message: error.message });
    return;
  }

  console.error(`Admin ${operation} failed`, error);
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

// GET route for fetching a paginated list of users with optional filters
export const getAdminUsers: RequestHandler = async (req, res) => {
  const parsed = adminUsersQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    sendValidationError(res, "Invalid user filters.", parsed.error.issues);
    return;
  }

  try {
    const result = await listUsers(parsed.data);
    res.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    sendAdminError(error, res, "load users");
  }
};

// PATCH route for updating a user's role (requires specific permission)
export const patchAdminUserRole: RequestHandler = async (req, res) => {
  const id = adminUserIdSchema.safeParse(req.params.id);
  if (!id.success) {
    res.status(400).json({ success: false, message: "Invalid user ID." });
    return;
  }
  const parsed = updateUserRoleSchema.safeParse(req.body);
  if (!parsed.success) {
    sendValidationError(res, "Invalid role assignment.", parsed.error.issues);
    return;
  }

  try {
    const user = await updateUserRole(
      id.data,
      res.locals.auth.user.id,
      parsed.data,
    );
    res.json({ success: true, data: user });
  } catch (error) {
    sendAdminError(error, res, "update user role");
  }
};

// PATCH route for updating a user's ban status (requires specific permission)
export const patchAdminUserBan: RequestHandler = async (req, res) => {
  const id = adminUserIdSchema.safeParse(req.params.id);
  if (!id.success) {
    res.status(400).json({ success: false, message: "Invalid user ID." });
    return;
  }
  const parsed = updateUserBanSchema.safeParse(req.body);
  if (!parsed.success) {
    sendValidationError(
      res,
      "Invalid account status change.",
      parsed.error.issues,
    );
    return;
  }

  try {
    const user = await updateUserBan(
      id.data,
      res.locals.auth.user.id,
      parsed.data,
    );
    res.json({ success: true, data: user });
  } catch (error) {
    sendAdminError(error, res, "update account status");
  }
};

// GET route for fetching platform statistics (requires specific permission)
export const getAdminStatistics: RequestHandler = async (_req, res) => {
  try {
    const statistics = await getPlatformStatistics();
    res.json({ success: true, data: statistics });
  } catch (error) {
    sendAdminError(error, res, "load platform statistics");
  }
};
