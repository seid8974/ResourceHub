import type { RequestHandler } from "express";
import type { Role } from "../../generated/prisma/client.js";
import { hasPermission, type Permission } from "../auth/permissions.js";

export const authorize = (requiredPermission: Permission): RequestHandler => {
  return (req, res, next) => {
    const session = res.locals.auth;

    if (!session) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    const role = session.user.role as Role;

    if (!hasPermission(role, requiredPermission)) {
      res.status(403).json({
        success: false,
        message: "You do not have permission to perform this action.",
      });
      return;
    }

    next();
  };
};
