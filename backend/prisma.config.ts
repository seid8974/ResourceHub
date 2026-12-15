import "dotenv/config";
import { defineConfig, env } from "prisma/config";

// Use Neon's direct connection for schema operations when configured; app
// requests continue to use the pooled DATABASE_URL in src/config/prisma.ts.
const migrationDatabaseUrl =
  process.env.DIRECT_DATABASE_URL ?? env("DATABASE_URL");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: migrationDatabaseUrl,
  },
});
