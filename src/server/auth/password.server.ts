/**
 * Password hashing with scrypt (memory-hard; OWASP configuration N=2^15, r=8, p=3).
 *
 * OWASP lists N=2^17/p=1, 2^16/p=2, 2^15/p=3 and 2^14/p=5 as equivalent. They differ in memory:
 * 2^17 needs 128 MiB per hash, the whole memory limit of a Cloudflare Workers isolate, while
 * 2^15 needs 32 MiB. On a server, hashes run one at a time so concurrent sign-ins cannot add up;
 * on Workers requests may not wait for each other, so there only the rate limit applies.
 *
 * Stored as scrypt$N$r$p$saltB64$hashB64, so older hashes keep verifying and are upgraded at
 * the next successful sign-in (see needsRehash).
 */
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { onWorkers } from "../lib/runtime.server";

const N = 2 ** 15;
const R = 8;
const P = 3;
const KEYLEN = 64;

let queue: Promise<unknown> = Promise.resolve();
function scrypt(pw: string, salt: Buffer, n: number, r: number, p: number): Promise<Buffer> {
  if (onWorkers) return derive(pw, salt, n, r, p);
  const next = queue.then(() => derive(pw, salt, n, r, p));
  queue = next.catch(() => {});
  return next;
}

function derive(pw: string, salt: Buffer, n: number, r: number, p: number): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scryptCb(pw.normalize("NFKC"), salt, KEYLEN, { N: n, r, p, maxmem: 256 * n * r }, (err, key) =>
      err ? reject(err) : resolve(key),
    ),
  );
}

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, N, R, P);
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, n, r, p, saltB64, hashB64] = parts as [string, string, string, string, string, string];
  const expected = Buffer.from(hashB64, "base64");
  const key = await scrypt(pw, Buffer.from(saltB64, "base64"), Number(n), Number(r), Number(p));
  return key.length === expected.length && timingSafeEqual(key, expected);
}

/** True when a stored hash uses parameters other than the current ones. */
export const needsRehash = (stored: string) => !stored.startsWith(`scrypt$${N}$${R}$${P}$`);

/** A real hash of a random value, verified when the account doesn't exist (equalises timing). */
let dummy: string | undefined;
export async function dummyHash() {
  dummy ??= await hashPassword(randomBytes(16).toString("hex"));
  return dummy;
}

export const PASSWORD_RULES = "At least 12 characters, including a letter and a number.";
export function passwordProblem(pw: string): string | null {
  if (pw.length < 12) return "Password must be at least 12 characters.";
  if (pw.length > 200) return "Password is too long.";
  if (!/[a-zA-Z]/.test(pw) || !/\d/.test(pw)) return "Password must include a letter and a number.";
  return null;
}
