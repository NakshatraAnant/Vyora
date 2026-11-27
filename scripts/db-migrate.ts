/** Apply version-controlled migrations from db/migrations to DATABASE_URL. */
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { env } from "../src/server/env.server";

const client = postgres(env().DATABASE_URL, { max: 1, prepare: false, onnotice: () => {} });
try {
  await migrate(drizzle(client), { migrationsFolder: "db/migrations" });
  console.log("Migrations applied.");
} finally {
  await client.end();
}
