import type { Role } from "../../generated/prisma/client.js";

// ==========================================
// 1. SYSTEM PERMISSIONS
// ==========================================

export const PERMISSIONS = {
  // Resource permissions
  VIEW_RESOURCES: "VIEW_RESOURCES",
  UPLOAD_RESOURCE: "UPLOAD_RESOURCE",
  EDIT_OWN_RESOURCE: "EDIT_OWN_RESOURCE",
  DELETE_OWN_RESOURCE: "DELETE_OWN_RESOURCE",
  DOWNLOAD_RESOURCE: "DOWNLOAD_RESOURCE",
  MANAGE_ALL_RESOURCES: "MANAGE_ALL_RESOURCES",
  MANAGE_RESOURCE_STATUS: "MANAGE_RESOURCE_STATUS",

  // Favorite permissions
  MANAGE_FAVORITES: "MANAGE_FAVORITES",

  // Reporting permissions
  REPORT_RESOURCE: "REPORT_RESOURCE",
  REVIEW_REPORTS: "REVIEW_REPORTS",

  // Moderation permissions
  HIDE_RESOURCE: "HIDE_RESOURCE",
  RESTORE_RESOURCE: "RESTORE_RESOURCE",
  REJECT_RESOURCE: "REJECT_RESOURCE",

  // User management
  MANAGE_USERS: "MANAGE_USERS",
  MANAGE_ROLES: "MANAGE_ROLES",

  // Category management
  MANAGE_CATEGORIES: "MANAGE_CATEGORIES",

  // Administration
  VIEW_STATISTICS: "VIEW_STATISTICS",
  MANAGE_SETTINGS: "MANAGE_SETTINGS",
  VIEW_AUDIT_LOGS: "VIEW_AUDIT_LOGS",
} as const;

// ==========================================
// 2. PERMISSION TYPE
// ==========================================

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

// ==========================================
// 3. ROLE-PERMISSION ASSIGNMENT
// ==========================================

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  USER: [
    PERMISSIONS.VIEW_RESOURCES,
    PERMISSIONS.UPLOAD_RESOURCE,
    PERMISSIONS.EDIT_OWN_RESOURCE,
    PERMISSIONS.DELETE_OWN_RESOURCE,
    PERMISSIONS.DOWNLOAD_RESOURCE,
    PERMISSIONS.MANAGE_FAVORITES,
    PERMISSIONS.REPORT_RESOURCE,
  ],

  MODERATOR: [
    PERMISSIONS.VIEW_RESOURCES,
    PERMISSIONS.UPLOAD_RESOURCE,
    PERMISSIONS.EDIT_OWN_RESOURCE,
    PERMISSIONS.DELETE_OWN_RESOURCE,
    PERMISSIONS.DOWNLOAD_RESOURCE,
    PERMISSIONS.MANAGE_FAVORITES,
    PERMISSIONS.REPORT_RESOURCE,

    PERMISSIONS.REVIEW_REPORTS,
    PERMISSIONS.HIDE_RESOURCE,
    PERMISSIONS.RESTORE_RESOURCE,
    PERMISSIONS.REJECT_RESOURCE,
    PERMISSIONS.MANAGE_RESOURCE_STATUS,
  ],

  ADMIN: Object.values(PERMISSIONS),
};

// ==========================================
// 4. CHECK USER PERMISSION
// ==========================================

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}
