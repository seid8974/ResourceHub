import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Prisma Client generation does not need a live database URL.
    // Migrations require DATABASE_URL to be set in backend/.env.
    url: process.env["DATABASE_URL"] ?? "",
  },
});
