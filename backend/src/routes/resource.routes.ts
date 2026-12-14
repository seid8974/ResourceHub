import { Router } from "express";
import {
  browsePendingResourcesController,
  browseResources,
  downloadResourceFile,
  deleteOwnedResourceController,
  getResource,
  patchOwnedResource,
  patchResourceStatus,
  postFileResource,
  postResource,
} from "../controllers/resource.controller.js";
import { PERMISSIONS } from "../auth/permissions.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { uploadResourceFile } from "../middleware/resource-upload.js";

const router = Router();

// GET all published resources with optional filters
router.get("/", browseResources);

// Moderators and admins can review pending submissions.
router.get(
  "/moderation/pending",
  authenticate,
  authorize(PERMISSIONS.MANAGE_RESOURCE_STATUS),
  browsePendingResourcesController,
);

// Authenticated members can download published files through the API.
router.get(
  "/:id/download",
  authenticate,
  authorize(PERMISSIONS.DOWNLOAD_RESOURCE),
  downloadResourceFile,
);

// GET a specific published resource by ID
router.get("/:id", getResource);

// Members can upload supported files for moderation.
router.post(
  "/upload",
  authenticate,
  authorize(PERMISSIONS.UPLOAD_RESOURCE),
  uploadResourceFile,
  postFileResource,
);

// POST route for submitting a new resource with authentication and authorization
router.post(
  "/",
  authenticate,
  authorize(PERMISSIONS.UPLOAD_RESOURCE),
  postResource,
);

// PATCH route for editing an owned resource
router.patch(
  "/:id",
  authenticate,
  authorize(PERMISSIONS.EDIT_OWN_RESOURCE),
  patchOwnedResource,
);

// DELETE route for deleting an owned resource
router.delete(
  "/:id",
  authenticate,
  authorize(PERMISSIONS.DELETE_OWN_RESOURCE),
  deleteOwnedResourceController,
);

// PATCH route for changing the status of a resource (requires specific permission)
router.patch(
  "/:id/status",
  authenticate,
  authorize(PERMISSIONS.MANAGE_RESOURCE_STATUS),
  patchResourceStatus,
);

export default router;
