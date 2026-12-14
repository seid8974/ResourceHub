import { Router } from "express";
import {
  deleteFavoriteController,
  getMyDownloadsController,
  getMyFavoritesController,
  getFavoriteStatusController,
  getMyProfile,
  getMyPreferencesController,
  getMyUploadsController,
  getMyUploadController,
  patchMyProfile,
  patchMyPreferencesController,
  putFavoriteController,
  recordExternalLinkOpenController,
} from "../controllers/user.controller.js";
import { PERMISSIONS } from "../auth/permissions.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import {
  getMyReportsController,
  postResourceReport,
} from "../controllers/report.controller.js";

const router = Router();

// All routes below this line require authentication
router.use(authenticate);

// GET route for fetching the authenticated user's profile
router.get("/", getMyProfile);

// PATCH route for updating the authenticated user's profile
router.patch("/", patchMyProfile);

router.get("/preferences", getMyPreferencesController);
router.patch("/preferences", patchMyPreferencesController);

// GET route for fetching the authenticated user's uploads
router.get("/uploads/:resourceId", getMyUploadController);
router.get("/uploads", getMyUploadsController);

// GET route for fetching the authenticated user's favorite resources
router.get("/favorites", getMyFavoritesController);
router.get("/favorites/:resourceId/status", getFavoriteStatusController);

// PUT route for adding a resource to the authenticated user's favorites
router.put(
  "/favorites/:resourceId",
  authorize(PERMISSIONS.MANAGE_FAVORITES),
  putFavoriteController,
);

// DELETE route for removing a resource from the authenticated user's favorites
router.delete(
  "/favorites/:resourceId",
  authorize(PERMISSIONS.MANAGE_FAVORITES),
  deleteFavoriteController,
);

// GET route for fetching the authenticated user's downloads
router.get("/downloads", getMyDownloadsController);

// GET route for fetching the authenticated user's reports
router.get("/reports", getMyReportsController);

// POST route for submitting a new resource report
router.post(
  "/reports",
  authorize(PERMISSIONS.REPORT_RESOURCE),
  postResourceReport,
);

router.post(
  "/downloads/:resourceId",
  authorize(PERMISSIONS.DOWNLOAD_RESOURCE),
  recordExternalLinkOpenController,
);

export default router;
