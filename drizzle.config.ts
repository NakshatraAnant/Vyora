import { defineConfig } from "drizzle-kit";

// Migrations live in db/migrations (not drizzle/, which Lovable reserves for its own managed database).
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./db/migrations",
  dbCredentials: {
    url: process.env["DATABASE_URL"] ?? "postgres://postgres@127.0.0.1:54329/postgres",
  },
  strict: true,
  verbose: true,
});
