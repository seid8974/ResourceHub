import { Router } from "express";
import {
  getAdminStatistics,
  getAdminUsers,
  patchAdminUserBan,
  patchAdminUserRole,
} from "../controllers/admin.controller.js";
import { PERMISSIONS } from "../auth/permissions.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { getAdminCategories } from "../controllers/category.controller.js";
import { postCategory, patchCategory, deleteCategory } from "../controllers/category.controller.js";

const router = Router();

router.get(
  "/categories",
  authenticate,
  authorize(PERMISSIONS.MANAGE_CATEGORIES),
  getAdminCategories,
);
router.post(
  "/categories",
  authenticate,
  authorize(PERMISSIONS.MANAGE_CATEGORIES),
  postCategory,
);
router.patch(
  "/categories/:id",
  authenticate,
  authorize(PERMISSIONS.MANAGE_CATEGORIES),
  patchCategory,
);
router.delete(
  "/categories/:id",
  authenticate,
  authorize(PERMISSIONS.MANAGE_CATEGORIES),
  deleteCategory,
);

// All routes below this line require authentication and authorization for admin actions
router.get(
  "/users",
  authenticate,
  authorize(PERMISSIONS.MANAGE_USERS),
  getAdminUsers,
);

// PATCH route for updating a user's role (requires specific permission)
router.patch(
  "/users/:id/role",
  authenticate,
  authorize(PERMISSIONS.MANAGE_ROLES),
  patchAdminUserRole,
);

// PATCH route for updating a user's ban status (requires specific permission)
router.patch(
  "/users/:id/ban",
  authenticate,
  authorize(PERMISSIONS.MANAGE_USERS),
  patchAdminUserBan,
);

// GET route for fetching platform statistics (requires specific permission)
router.get(
  "/stats",
  authenticate,
  authorize(PERMISSIONS.VIEW_STATISTICS),
  getAdminStatistics,
);

export default router;
