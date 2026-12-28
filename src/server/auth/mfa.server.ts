/**
 * Two-step verification with an authenticator app (TOTP, RFC 6238: SHA-1, 6 digits, 30 s).
 * Secrets are encrypted at rest, codes cannot be replayed, recovery codes are stored hashed
 * and work once. The step between password and code is a short-lived signed challenge, so no
 * session exists until both factors have been checked.
 */
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { and, eq, lt } from "drizzle-orm";
import { renderSVG } from "uqr";
import { db } from "../db/client.server";
import { users } from "../db/schema";
import { env, mfaRequired } from "../env.server";
import { audit } from "../lib/audit.server";
import { hmacHex, sha256Hex } from "../lib/crypto.server";
import { AppError } from "../lib/errors";
import { enforceRateLimit } from "../lib/rate-limit.server";
import { verifyPassword } from "./password.server";
import type { Actor } from "./types";

const STEP_SECONDS = 30;
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32(buf: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const b of buf) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  return bits ? out + B32[(value << (5 - bits)) & 31] : out;
}

export function totpAt(secret: Buffer, counter: number): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const mac = createHmac("sha1", secret).update(msg).digest();
  const o = mac[mac.length - 1]! & 15;
  return String((mac.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
export const currentCounter = (now = Date.now()) => Math.floor(now / 1000 / STEP_SECONDS);

/** The counter a code matches (one step either side for clock drift), or null. */
export function matchTotp(secret: Buffer, code: string, now = Date.now()): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const c = currentCounter(now);
  for (const k of [c, c - 1, c + 1])
    if (timingSafeEqual(Buffer.from(totpAt(secret, k)), Buffer.from(code))) return k;
  return null;
}

const encKey = () => createHash("sha256").update(`vyora:mfa:${env().APP_SECRET}`).digest();
function encrypt(plain: Buffer): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", encKey(), iv);
  const body = Buffer.concat([c.update(plain), c.final()]);
  return [iv, c.getAuthTag(), body].map((b) => b.toString("base64")).join(".");
}
function decrypt(stored: string): Buffer {
  const [iv, tag, body] = stored.split(".").map((p) => Buffer.from(p, "base64"));
  const d = createDecipheriv("aes-256-gcm", encKey(), iv!, { authTagLength: 16 });
  d.setAuthTag(tag!);
  return Buffer.concat([d.update(body!), d.final()]);
}

// ───────────── challenge between the two sign-in steps ─────────────

const CHALLENGE_MINUTES = 5;
export async function createChallenge(userId: string, now = Date.now()) {
  const body = `${userId}.${now + CHALLENGE_MINUTES * 60_000}`;
  return `${body}.${await hmacHex(`mfa-challenge:${body}`)}`;
}
async function readChallenge(token: string): Promise<string> {
  const [userId, exp, sig] = token.split(".");
  const good = await hmacHex(`mfa-challenge:${userId}.${exp}`);
  if (
    !userId ||
    !sig ||
    sig.length !== good.length ||
    !timingSafeEqual(Buffer.from(sig), Buffer.from(good)) ||
    Number(exp) < Date.now()
  )
    throw new AppError("UNAUTHENTICATED", "This sign-in has expired. Please start again.");
  return userId;
}

const BAD_CODE = () =>
  new AppError("VALIDATION", "That code isn't valid. Try the newest one from your app.", {
    code: "Invalid code",
  });
const normaliseRecovery = (c: string) => c.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Accept a TOTP or a recovery code for this user, consuming it. */
async function consumeCode(userId: string, code: string): Promise<"totp" | "recovery"> {
  await enforceRateLimit(`mfa:${userId}`, 8, 15 * 60);
  const [u] = await db().select().from(users).where(eq(users.id, userId)).limit(1);
  if (!u?.mfaSecret || !u.isActive) throw BAD_CODE();
  const counter = matchTotp(decrypt(u.mfaSecret), code.replace(/\s/g, ""));
  if (counter !== null) {
    // Conditional update: the same code used twice, even at once, succeeds only once.
    const done = await db()
      .update(users)
      .set({ mfaLastCounter: counter })
      .where(and(eq(users.id, userId), lt(users.mfaLastCounter, counter)))
      .returning({ id: users.id });
    if (!done.length) throw BAD_CODE();
    return "totp";
  }
  const hash = await sha256Hex(normaliseRecovery(code));
  if (!u.mfaRecoveryHashes.includes(hash)) throw BAD_CODE();
  await db().transaction(async (tx) => {
    const [row] = await tx
      .select({ h: users.mfaRecoveryHashes })
      .from(users)
      .where(eq(users.id, userId))
      .for("update");
    if (!row?.h.includes(hash)) throw BAD_CODE();
    await tx
      .update(users)
      .set({ mfaRecoveryHashes: row.h.filter((x) => x !== hash) })
      .where(eq(users.id, userId));
  });
  return "recovery";
}

/** Second sign-in step. Returns the user id once the code is accepted. */
export async function completeChallenge(token: string, code: string) {
  const userId = await readChallenge(token);
  const method = await consumeCode(userId, code);
  await db().update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, userId));
  return { userId, method };
}

// ───────────── enrolment ─────────────

/** Start (or restart) enrolment. Nothing is active until a code is confirmed. */
export async function beginEnrolment(actor: Actor) {
  if (actor.mfaEnabled)
    throw new AppError("CONFLICT", "Two-step verification is already on for this account.");
  const secret = randomBytes(20);
  await db()
    .update(users)
    .set({ mfaSecret: encrypt(secret), mfaEnabledAt: null, mfaLastCounter: 0 })
    .where(eq(users.id, actor.id));
  const key = base32(secret);
  const uri = `otpauth://totp/${encodeURIComponent(`VYORA:${actor.email}`)}?secret=${key}&issuer=VYORA&algorithm=SHA1&digits=6&period=30`;
  return { key: key.match(/.{1,4}/g)!.join(" "), qrSvg: renderSVG(uri, { border: 2 }) };
}

export async function confirmEnrolment(actor: Actor, code: string) {
  if (actor.mfaEnabled) throw new AppError("CONFLICT", "Two-step verification is already on.");
  await consumeCode(actor.id, code);
  const codes = Array.from({ length: 10 }, () => {
    const raw = base32(randomBytes(7)).toLowerCase().slice(0, 10);
    return `${raw.slice(0, 5)}-${raw.slice(5)}`;
  });
  await db()
    .update(users)
    .set({
      mfaEnabledAt: new Date(),
      mfaRecoveryHashes: await Promise.all(codes.map((c) => sha256Hex(normaliseRecovery(c)))),
    })
    .where(eq(users.id, actor.id));
  await audit(actor, { action: "user.mfa_enabled", entityType: "user", entityId: actor.id });
  return { recoveryCodes: codes };
}

const CLEARED = {
  mfaSecret: null,
  mfaEnabledAt: null,
  mfaLastCounter: 0,
  mfaRecoveryHashes: [] as string[],
};

export async function disableOwnMfa(actor: Actor, password: string) {
  if (mfaRequired())
    throw new AppError("FORBIDDEN", "Two-step verification is required for every team member.");
  const [u] = await db().select().from(users).where(eq(users.id, actor.id));
  if (!u || !(await verifyPassword(password, u.passwordHash)))
    throw new AppError("VALIDATION", "Current password is incorrect.", {
      password: "Current password is incorrect.",
    });
  await db().update(users).set(CLEARED).where(eq(users.id, actor.id));
  await audit(actor, { action: "user.mfa_disabled", entityType: "user", entityId: actor.id });
}

/** For a colleague who lost their phone. The caller checks who may reset whom. */
export async function resetMfaFor(actor: Actor, userId: string) {
  await db().update(users).set(CLEARED).where(eq(users.id, userId));
  await audit(actor, {
    action: "user.mfa_reset",
    entityType: "user",
    entityId: userId,
    summary: "Two-step verification reset by an administrator",
  });
}
