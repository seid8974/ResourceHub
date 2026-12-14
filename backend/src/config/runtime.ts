import "dotenv/config";

export const PORT = Number(process.env.PORT ?? 5000);
export const BASE_URL = process.env.BASE_URL ?? `http://localhost:${PORT}`;
export const FRONTEND_ORIGIN = new URL(
  process.env.FRONTEND_URL ?? "http://localhost:5173",
).origin;
export const BASE_ORIGIN = new URL(BASE_URL).origin;
