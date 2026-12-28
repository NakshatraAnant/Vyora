/**
 * Create (or reset the password of) a Super Admin from the command line.
 * There is deliberately no public sign-up and no hard-coded credential.
 *
 *   npm run admin:create -- --email you@example.com --name "Your Name"
 * The password is read from ADMIN_PASSWORD, or prompted for interactively.
 */
import { createInterface } from "node:readline/promises";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { hashPassword, passwordProblem, PASSWORD_RULES } from "../src/server/auth/password.server";
import * as schema from "../src/server/db/schema";
import { env } from "../src/server/env.server";

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

const email = arg("email")?.trim().toLowerCase();
const name = arg("name") ?? "Administrator";
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Usage: npm run admin:create -- --email you@example.com [--name "Name"]');
  process.exit(1);
}
let password = process.env["ADMIN_PASSWORD"];
if (!password) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  password = await rl.question(`Password (${PASSWORD_RULES}): `);
  rl.close();
}
const problem = passwordProblem(password);
if (problem) {
  console.error(problem);
  process.exit(1);
}

const client = postgres(env().DATABASE_URL, { max: 1, prepare: false, onnotice: () => {} });
const db = drizzle(client, { schema });
try {
  const [role] = await db.select().from(schema.roles).where(eq(schema.roles.key, "super_admin"));
  if (!role) throw new Error("Roles missing — run `npm run db:seed` first.");
  const hash = await hashPassword(password);
  const [existing] = await db
    .select()
    .from(schema.users)
    .where(sql`lower(${schema.users.email}) = ${email}`);
  if (existing) {
    await db
      .update(schema.users)
      .set({
        passwordHash: hash,
        roleId: role.id,
        isActive: true,
        failedLoginCount: 0,
        lockedUntil: null,
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, existing.id));
    await db.delete(schema.sessions).where(eq(schema.sessions.userId, existing.id));
    console.log(`Updated ${email}: password reset and Super Admin role ensured.`);
  } else {
    await db.insert(schema.users).values({ email, name, roleId: role.id, passwordHash: hash });
    console.log(`Created Super Admin ${email}.`);
  }
  await db.insert(schema.auditLogs).values({
    action: existing ? "user.cli_reset" : "user.cli_created",
    entityType: "user",
    summary: `CLI: ${email}`,
  });
} finally {
  await client.end();
}
