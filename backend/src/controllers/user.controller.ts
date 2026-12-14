import type { RequestHandler } from "express";
import {
  memberListQuerySchema,
  memberPreferencesPatchSchema,
  memberResourceIdSchema,
  updateProfileSchema,
} from "../schemas/user.schema.js";
import {
  addFavorite,
  getMemberProfile,
  getMemberPreferences,
  getMyDownloads,
  getMyFavorites,
  getFavoriteStatus,
  getMyUploads,
  getMyUpload,
  MemberServiceError,
  removeFavorite,
  trackPublishedLinkOpen,
  updateMemberProfile,
  updateMemberPreferences,
} from "../services/user.service.js";

function sendMemberError(
  error: unknown,
  res: Parameters<RequestHandler>[1],
  operation: string,
): void {
  if (error instanceof MemberServiceError) {
    res
      .status(error.statusCode)
      .json({ success: false, message: error.message });
    return;
  }

  console.error(`Member ${operation} failed`, error);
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

function parseListQuery(
  req: Parameters<RequestHandler>[0],
  res: Parameters<RequestHandler>[1],
) {
  const parsed = memberListQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    sendValidationError(res, "Invalid pagination values.", parsed.error.issues);
    return null;
  }
  return parsed.data;
}

// GET route for fetching the authenticated user's profile
export const getMyProfile: RequestHandler = async (_req, res) => {
  try {
    const profile = await getMemberProfile(res.locals.auth.user.id);
    res.json({ success: true, data: profile });
  } catch (error) {
    sendMemberError(error, res, "load profile");
  }
};

// PATCH route for updating the authenticated user's profile
export const patchMyProfile: RequestHandler = async (req, res) => {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    sendValidationError(res, "Invalid profile data.", parsed.error.issues);
    return;
  }

  try {
    const profile = await updateMemberProfile(
      res.locals.auth.user.id,
      parsed.data,
    );
    res.json({ success: true, data: profile });
  } catch (error) {
    sendMemberError(error, res, "update profile");
  }
};

export const getMyPreferencesController: RequestHandler = async (_req, res) => {
  try {
    const data = await getMemberPreferences(res.locals.auth.user.id);
    res.json({ success: true, data });
  } catch (error) {
    sendMemberError(error, res, "load preferences");
  }
};

export const patchMyPreferencesController: RequestHandler = async (req, res) => {
  const parsed = memberPreferencesPatchSchema.safeParse(req.body);
  if (!parsed.success) {
    sendValidationError(res, "Invalid preferences.", parsed.error.issues);
    return;
  }
  try {
    const data = await updateMemberPreferences(res.locals.auth.user.id, parsed.data);
    res.json({ success: true, data });
  } catch (error) {
    sendMemberError(error, res, "save preferences");
  }
};

// GET route for fetching the authenticated user's uploads
export const getMyUploadsController: RequestHandler = async (req, res) => {
  const query = parseListQuery(req, res);
  if (!query) return;

  try {
    const result = await getMyUploads(res.locals.auth.user.id, query);
    res.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    sendMemberError(error, res, "load uploads");
  }
};

export const getMyUploadController: RequestHandler = async (req, res) => {
  const id = memberResourceIdSchema.safeParse(req.params.resourceId);
  if (!id.success) {
    res.status(400).json({ success: false, message: "Invalid resource ID." });
    return;
  }
  try {
    const resource = await getMyUpload(res.locals.auth.user.id, id.data);
    res.json({ success: true, data: resource });
  } catch (error) {
    sendMemberError(error, res, "load upload");
  }
};

// GET route for fetching the authenticated user's favorite resources
export const getMyFavoritesController: RequestHandler = async (req, res) => {
  const query = parseListQuery(req, res);
  if (!query) return;

  try {
    const result = await getMyFavorites(res.locals.auth.user.id, query);
    res.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    sendMemberError(error, res, "load favorites");
  }
};

export const getFavoriteStatusController: RequestHandler = async (req, res) => {
  const id = memberResourceIdSchema.safeParse(req.params.resourceId);
  if (!id.success) {
    res.status(400).json({ success: false, message: "Invalid resource ID." });
    return;
  }
  try {
    const result = await getFavoriteStatus(res.locals.auth.user.id, id.data);
    res.json({ success: true, data: result });
  } catch (error) {
    sendMemberError(error, res, "load favorite status");
  }
};

// PUT route for adding a resource to the authenticated user's favorites
export const putFavoriteController: RequestHandler = async (req, res) => {
  const id = memberResourceIdSchema.safeParse(req.params.resourceId);
  if (!id.success) {
    res.status(400).json({ success: false, message: "Invalid resource ID." });
    return;
  }

  try {
    const favorite = await addFavorite(res.locals.auth.user.id, id.data);
    res.status(200).json({ success: true, data: favorite });
  } catch (error) {
    sendMemberError(error, res, "add favorite");
  }
};

// DELETE route for removing a resource from the authenticated user's favorites
export const deleteFavoriteController: RequestHandler = async (req, res) => {
  const id = memberResourceIdSchema.safeParse(req.params.resourceId);
  if (!id.success) {
    res.status(400).json({ success: false, message: "Invalid resource ID." });
    return;
  }

  try {
    await removeFavorite(res.locals.auth.user.id, id.data);
    res.json({ success: true, message: "Favorite removed." });
  } catch (error) {
    sendMemberError(error, res, "remove favorite");
  }
};

// GET route for fetching the authenticated user's downloads
export const getMyDownloadsController: RequestHandler = async (req, res) => {
  const query = parseListQuery(req, res);
  if (!query) return;

  try {
    const result = await getMyDownloads(res.locals.auth.user.id, query);
    res.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    sendMemberError(error, res, "load download history");
  }
};

// POST route for recording an external link open for a published resource
export const recordExternalLinkOpenController: RequestHandler = async (
  req,
  res,
) => {
  const id = memberResourceIdSchema.safeParse(req.params.resourceId);
  if (!id.success) {
    res.status(400).json({ success: false, message: "Invalid resource ID." });
    return;
  }

  try {
    const result = await trackPublishedLinkOpen(
      res.locals.auth.user.id,
      id.data,
    );
    res.json({ success: true, data: result });
  } catch (error) {
    sendMemberError(error, res, "record link open");
  }
};
