/**
 * Seed the database. Safe to re-run.
 *   npm run db:seed
 * Optionally create the first Super Admin in the same step:
 *   SEED_ADMIN_EMAIL=… SEED_ADMIN_PASSWORD=… npm run db:seed
 */
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { hashPassword, passwordProblem } from "../src/server/auth/password.server";
import type { Db } from "../src/server/db/client.server";
import * as schema from "../src/server/db/schema";
import { seed } from "../src/server/db/seed";
import { env } from "../src/server/env.server";

const client = postgres(env().DATABASE_URL, { max: 1, prepare: false, onnotice: () => {} });
const adminEmail = process.env["SEED_ADMIN_EMAIL"];
const adminPassword = process.env["SEED_ADMIN_PASSWORD"];
if (adminPassword && passwordProblem(adminPassword)) {
  console.error(`SEED_ADMIN_PASSWORD rejected: ${passwordProblem(adminPassword)}`);
  process.exit(1);
}
try {
  const done = await seed(drizzle(client, { schema }) as unknown as Db, {
    ...(adminEmail ? { adminEmail } : {}),
    ...(adminPassword ? { adminPassword } : {}),
    ...(process.env["SEED_ADMIN_NAME"] ? { adminName: process.env["SEED_ADMIN_NAME"] } : {}),
    hashPassword,
  });
  console.log(
    done.length ? `Seeded: ${done.join(", ")}` : "Nothing to seed — database already populated.",
  );
  if (!adminEmail)
    console.log("No admin created. Run `npm run admin:create` to add the first Super Admin.");
} finally {
  await client.end();
}
