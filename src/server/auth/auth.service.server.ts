/**
 * Authentication service: credential checks, lockout, sessions and password resets.
 * Request-independent so it can be unit tested; cookie handling lives in context.server.ts.
 */
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { ALL_PERMISSIONS, type Permission } from "@/lib/permissions";
import { db } from "../db/client.server";
import { passwordResetTokens, rolePermissions, roles, sessions, users } from "../db/schema";
import { env } from "../env.server";
import { audit } from "../lib/audit.server";
import { randomToken, sha256Hex } from "../lib/crypto.server";
import { AppError } from "../lib/errors";
import { log } from "../lib/logger.server";
import {
  dummyHash,
  hashPassword,
  needsRehash,
  passwordProblem,
  verifyPassword,
} from "./password.server";
import type { Actor } from "./types";

export const MAX_FAILED_LOGINS = 8;
export const LOCKOUT_MINUTES = 15;
/** Hard ceiling on a session regardless of activity. */
const ABSOLUTE_SESSION_DAYS = 7;
const TOUCH_INTERVAL_MS = 5 * 60 * 1000;

/**
 * One message for every failed sign-in. Unknown address, wrong password, locked and deactivated
 * accounts must be indistinguishable, or the form tells an attacker who works here.
 */
const INVALID =
  "We couldn't sign you in. Check your email and password; after several failed attempts, sign-in pauses for 15 minutes.";

export async function authenticate(email: string, password: string) {
  const [user] = await db()
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${email.trim().toLowerCase()}`)
    .limit(1);

  const locked = !!user?.lockedUntil && user.lockedUntil > new Date();
  if (!user || locked) {
    // Same work as a real check, so response time reveals nothing either.
    await verifyPassword(password, await dummyHash());
    if (user) log.warn("auth.locked_attempt", { userId: user.id });
    throw new AppError("UNAUTHENTICATED", INVALID);
  }
  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) {
    const failed = user.failedLoginCount + 1;
    const lock = failed >= MAX_FAILED_LOGINS;
    await db()
      .update(users)
      .set({
        failedLoginCount: lock ? 0 : failed,
        lockedUntil: lock ? new Date(Date.now() + LOCKOUT_MINUTES * 60_000) : user.lockedUntil,
      })
      .where(eq(users.id, user.id));
    if (lock) log.warn("auth.locked", { userId: user.id });
    throw new AppError("UNAUTHENTICATED", INVALID);
  }
  if (!user.isActive) {
    log.warn("auth.deactivated_attempt", { userId: user.id });
    throw new AppError("UNAUTHENTICATED", INVALID);
  }
  await db()
    .update(users)
    .set({
      failedLoginCount: 0,
      lockedUntil: null,
      // With MFA the sign-in only counts once the second step succeeds.
      ...(user.mfaEnabledAt ? {} : { lastLoginAt: new Date() }),
      ...(needsRehash(user.passwordHash) ? { passwordHash: await hashPassword(password) } : {}),
    })
    .where(eq(users.id, user.id));
  return user;
}

export async function createSession(
  userId: string,
  meta: { ipHash: string | null; userAgent: string | null },
) {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + env().SESSION_TTL_HOURS * 3600_000);
  const [row] = await db()
    .insert(sessions)
    .values({
      tokenHash: await sha256Hex(token),
      userId,
      expiresAt,
      ipHash: meta.ipHash,
      userAgent: meta.userAgent?.slice(0, 300) ?? null,
    })
    .returning({ id: sessions.id });
  return { token, expiresAt, sessionId: row!.id };
}

export async function permissionsForRole(roleId: string, roleKey: string): Promise<Permission[]> {
  if (roleKey === "super_admin") return [...ALL_PERMISSIONS];
  const rows = await db()
    .select({ p: rolePermissions.permission })
    .from(rolePermissions)
    .where(eq(rolePermissions.roleId, roleId));
  const known = new Set<string>(ALL_PERMISSIONS);
  return rows.map((r) => r.p).filter((p): p is Permission => known.has(p));
}

/** Resolve a raw session token to an Actor, sliding the idle expiry. Returns null when invalid. */
export async function actorFromToken(token: string, ipHash: string | null): Promise<Actor | null> {
  if (!token || token.length > 200) return null;
  const tokenHash = await sha256Hex(token);
  const [row] = await db()
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      lastSeenAt: sessions.lastSeenAt,
      createdAt: sessions.createdAt,
      userId: users.id,
      email: users.email,
      name: users.name,
      isActive: users.isActive,
      mfaEnabledAt: users.mfaEnabledAt,
      roleId: roles.id,
      roleKey: roles.key,
      roleName: roles.name,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .innerJoin(roles, eq(roles.id, users.roleId))
    .where(eq(sessions.tokenHash, tokenHash))
    .limit(1);
  if (!row) return null;
  const now = Date.now();
  const absoluteEnd = row.createdAt.getTime() + ABSOLUTE_SESSION_DAYS * 86400_000;
  if (row.expiresAt.getTime() <= now || absoluteEnd <= now || !row.isActive) {
    await db().delete(sessions).where(eq(sessions.id, row.sessionId));
    return null;
  }
  let renewedUntil: Date | undefined;
  if (now - row.lastSeenAt.getTime() > TOUCH_INTERVAL_MS) {
    const expiresAt = new Date(Math.min(now + env().SESSION_TTL_HOURS * 3600_000, absoluteEnd));
    await db()
      .update(sessions)
      .set({ lastSeenAt: new Date(now), expiresAt })
      .where(eq(sessions.id, row.sessionId));
    renewedUntil = expiresAt;
  }
  return {
    ...(renewedUntil ? { renewedUntil } : {}),
    id: row.userId,
    email: row.email,
    name: row.name,
    roleKey: row.roleKey,
    roleName: row.roleName,
    permissions: await permissionsForRole(row.roleId, row.roleKey),
    mfaEnabled: !!row.mfaEnabledAt,
    sessionId: row.sessionId,
    ipHash,
  };
}

export async function revokeSessionByToken(token: string) {
  await db()
    .delete(sessions)
    .where(eq(sessions.tokenHash, await sha256Hex(token)));
}

export async function revokeUserSessions(userId: string) {
  await db().delete(sessions).where(eq(sessions.userId, userId));
}

export async function pruneExpiredSessions() {
  await db()
    .delete(sessions)
    .where(sql`${sessions.expiresAt} < now()`);
}

// ─────────────── password reset (admin-issued link; no email service yet) ───────────────

const RESET_TTL_MINUTES = 60;

/** Creates a single-use reset token. The admin shares the link with the user out of band. */
export async function issuePasswordReset(actor: Actor, userId: string) {
  const token = randomToken(32);
  await db()
    .delete(passwordResetTokens)
    .where(and(eq(passwordResetTokens.userId, userId), isNull(passwordResetTokens.usedAt)));
  await db()
    .insert(passwordResetTokens)
    .values({
      userId,
      tokenHash: await sha256Hex(token),
      expiresAt: new Date(Date.now() + RESET_TTL_MINUTES * 60_000),
      createdById: actor.id,
    });
  await audit(actor, {
    action: "user.password_reset_issued",
    entityType: "user",
    entityId: userId,
    summary: "Issued a password reset link",
  });
  return { token, expiresInMinutes: RESET_TTL_MINUTES };
}

export async function completePasswordReset(token: string, newPassword: string) {
  const problem = passwordProblem(newPassword);
  if (problem) throw new AppError("VALIDATION", problem, { password: problem });
  const [row] = await db()
    .select()
    .from(passwordResetTokens)
    .where(
      and(
        eq(passwordResetTokens.tokenHash, await sha256Hex(token)),
        isNull(passwordResetTokens.usedAt),
        gt(passwordResetTokens.expiresAt, new Date()),
      ),
    )
    .limit(1);
  if (!row) throw new AppError("BAD_REQUEST", "This reset link is invalid or has expired.");
  await db().transaction(async (tx) => {
    await tx
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(eq(passwordResetTokens.id, row.id));
    await tx
      .update(users)
      .set({
        passwordHash: await hashPassword(newPassword),
        passwordChangedAt: new Date(),
        failedLoginCount: 0,
        lockedUntil: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, row.userId));
    await tx.delete(sessions).where(eq(sessions.userId, row.userId));
  });
  await audit(null, {
    action: "user.password_reset_completed",
    entityType: "user",
    entityId: row.userId,
    summary: "Password reset via link",
  });
}

export async function changeOwnPassword(actor: Actor, current: string, next: string) {
  const [u] = await db().select().from(users).where(eq(users.id, actor.id)).limit(1);
  if (!u || !(await verifyPassword(current, u.passwordHash)))
    throw new AppError("VALIDATION", "Current password is incorrect.", {
      current: "Current password is incorrect.",
    });
  const problem = passwordProblem(next);
  if (problem) throw new AppError("VALIDATION", problem, { password: problem });
  await db()
    .update(users)
    .set({
      passwordHash: await hashPassword(next),
      passwordChangedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(users.id, actor.id));
  // Sign out every other session.
  await db()
    .delete(sessions)
    .where(and(eq(sessions.userId, actor.id), sql`${sessions.id} <> ${actor.sessionId}`));
  await audit(actor, { action: "user.password_changed", entityType: "user", entityId: actor.id });
}
