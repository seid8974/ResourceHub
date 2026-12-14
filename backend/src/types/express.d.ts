import type { AuthSession } from "../lib/auth.js";

declare global {
  namespace Express {
    interface Locals {
      auth?: AuthSession;
    }
  }
}

export {};
