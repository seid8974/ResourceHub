import { Router } from "express";
import {
  getReportReviewQueue,
  patchReportDecision,
} from "../controllers/report.controller.js";
import { PERMISSIONS } from "../auth/permissions.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

const router = Router();

// All routes below this line require authentication and authorization for reviewing reports
router.use(authenticate, authorize(PERMISSIONS.REVIEW_REPORTS));

// GET route for fetching the report review queue
router.get("/", getReportReviewQueue);

// PATCH route for updating the decision on a specific report
router.patch("/:id", patchReportDecision);

export default router;
