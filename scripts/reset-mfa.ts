/** Break-glass: clear two-step verification for one user. npm run admin:reset-mfa -- user@example.com */
import { eq } from "drizzle-orm";
import { db } from "../src/server/db/client.server";
import { users } from "../src/server/db/schema";
import { audit } from "../src/server/lib/audit.server";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error("Usage: npm run admin:reset-mfa -- user@example.com");
  process.exit(1);
}
const [u] = await db()
  .update(users)
  .set({ mfaSecret: null, mfaEnabledAt: null, mfaLastCounter: 0, mfaRecoveryHashes: [] })
  .where(eq(users.email, email))
  .returning({ id: users.id });
if (u)
  await audit(null, {
    action: "user.mfa_reset",
    entityType: "user",
    entityId: u.id,
    summary: "Reset from the command line",
  });
console.log(u ? "Two-step verification cleared." : "No user with that email.");
process.exit(u ? 0 : 1);
