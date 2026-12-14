import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin } from "better-auth/plugins";
import { createAccessControl } from "better-auth/plugins/access";
import {
  adminAc,
  defaultStatements,
  userAc,
} from "better-auth/plugins/admin/access";

import { prisma } from "../config/prisma.js";
import { BASE_URL, BASE_ORIGIN, FRONTEND_ORIGIN } from "../config/runtime.js";
import bcrypt from "bcryptjs";

const accessControl = createAccessControl(defaultStatements);

// Keep Better Auth role values aligned with the Prisma Role enum.
const moderatorRole = accessControl.newRole({ user: [], session: [] });

export const auth = betterAuth({
  
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  secret: process.env.AUTH_SECRET!,
  baseURL: BASE_URL,
  trustedOrigins: [FRONTEND_ORIGIN, BASE_ORIGIN],

  emailAndPassword: {
    enabled: true,
    // Self-service sign-up is enabled by default.
    password: {
      hash: async (password: string) => bcrypt.hash(password, 12),
      verify: async ({ password, hash }) => bcrypt.compare(password, hash),
    },
    
    sendResetPassword: async ({ user, url }) => {
      const apiKey = process.env.RESEND_API_KEY;
      const from = process.env.MAIL_FROM;

      if (!apiKey || !from) {
        if (process.env.NODE_ENV === "development") {
          console.info(`Password reset link for ${user.email}: ${url}`);
          return;
        }
        throw new Error("Password recovery email is not configured");
      }

      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [user.email],
          subject: "Reset your ResourceHub password",
          html: `<p>Use this link to reset your ResourceHub password:</p><p><a href="${url}">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`,
        }),
      });

      if (!response.ok) {
        console.error("Password reset email delivery failed", response.status);
        throw new Error("Could not send password recovery email");
      }
    },
  },

  plugins: [
    admin({
      defaultRole: "USER",
      adminRoles: ["ADMIN"],
      ac: accessControl,
      roles: {
        USER: userAc,
        MODERATOR: moderatorRole,
        ADMIN: adminAc,
      },
    }),
  ],
});
