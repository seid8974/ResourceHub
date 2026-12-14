import { Router } from "express";
import {
  deleteCategory,
  getCategories,
  patchCategory,
  postCategory,
} from "../controllers/category.controller.js";
import { PERMISSIONS } from "../auth/permissions.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

const router = Router();

// Active categories are available to visitors and signed-in members.
router.get("/", getCategories);

// Category changes are limited to admins with the management permission.
router.post(
  "/",
  authenticate,
  authorize(PERMISSIONS.MANAGE_CATEGORIES),
  postCategory,
);

// PATCH route
router.patch(
  "/:id",
  authenticate,
  authorize(PERMISSIONS.MANAGE_CATEGORIES),
  patchCategory,
);

// DELETE route
router.delete(
  "/:id",
  authenticate,
  authorize(PERMISSIONS.MANAGE_CATEGORIES),
  deleteCategory,
);

export default router;
