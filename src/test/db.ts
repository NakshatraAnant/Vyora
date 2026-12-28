/**
 * Test database: a private in-process PostgreSQL (PGlite) per test file, loaded from a
 * snapshot built with the real migrations and the real seed (src/test/global-db.ts).
 * No external services and no real customer data.
 */
import { readFile } from "node:fs/promises";
import { inject } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { eq } from "drizzle-orm";
import { hashPassword } from "@/server/auth/password.server";
import type { Actor } from "@/server/auth/types";
import { setDbForTests, type Db } from "@/server/db/client.server";
import * as schema from "@/server/db/schema";
import { resetEnvForTests } from "@/server/env.server";
import { ALL_PERMISSIONS, DEFAULT_ROLES } from "@/lib/permissions";

export async function setupTestDb() {
  process.env["DATABASE_URL"] ??= "postgres://unused-in-tests";
  process.env["APP_SECRET"] ??= "test-secret-test-secret-test-secret-0123";
  process.env["NODE_ENV"] = "test";
  process.env["LOG_LEVEL"] = "error";
  resetEnvForTests();
  const snapshot = new Blob([new Uint8Array(await readFile(inject("dbSnapshot")))]);
  const client = new PGlite({ loadDataDir: snapshot });
  const db = drizzle(client, { schema }) as unknown as Db;
  setDbForTests(db);
  return {
    db,
    close: async () => {
      setDbForTests(undefined);
      await client.close();
    },
  };
}

/** Create a real user in a seeded role and return the Actor the server would build for them. */
export async function makeActor(
  db: Db,
  roleKey: string,
  email = `${roleKey}@vyora.test`,
): Promise<Actor> {
  const [role] = await db.select().from(schema.roles).where(eq(schema.roles.key, roleKey));
  // Cheap hash: these accounts never log in through scrypt in tests that use makeActor.
  const [u] = await db
    .insert(schema.users)
    .values({ email, name: roleKey, roleId: role!.id, passwordHash: "scrypt$2$1$1$AA==$AA==" })
    .returning();
  const perms =
    roleKey === "super_admin"
      ? ALL_PERMISSIONS
      : DEFAULT_ROLES.find((r) => r.key === roleKey)!.permissions;
  return {
    id: u!.id,
    email,
    name: roleKey,
    roleKey,
    roleName: role!.name,
    permissions: [...perms],
    mfaEnabled: false,
    sessionId: crypto.randomUUID(),
    ipHash: null,
  };
}

export { hashPassword };

export const validEnquiry = (over: Record<string, unknown> = {}) => ({
  name: "Asha Test",
  email: "asha@example.test",
  phone: "+91 98765 43210",
  city: "Jaipur",
  projectType: "Residential",
  propertyType: "Apartment",
  area: "2,400",
  budget: "₹1 – 3 crore",
  timeline: "3 – 6 months",
  description: "A three-bedroom apartment needing a full interior.",
  consent: true,
  website: "",
  elapsedMs: 15000,
  sourcePath: "/contact",
  ...over,
});
