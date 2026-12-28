/**
 * Request-bound auth helpers: session cookie, current actor and permission guards.
 * Every protected server function starts with `requirePermission(...)`.
 */
import {
  deleteCookie,
  getCookie,
  getRequestHeader,
  getRequestIP,
  getRequestUrl,
  setCookie,
} from "@tanstack/react-start/server";
import { hasPermission, type Permission } from "@/lib/permissions";
import { env, mfaRequired } from "../env.server";
import { isHttpsRequest, resolveClientIp } from "../lib/client-ip";
import { hmacHex } from "../lib/crypto.server";
import { AppError, forbidden, unauthenticated } from "../lib/errors";
import { actorFromToken } from "./auth.service.server";
import type { Actor } from "./types";

const header = (name: string) => {
  try {
    return getRequestHeader(name as Parameters<typeof getRequestHeader>[0]) ?? null;
  } catch {
    return null;
  }
};

function secureCookies(): boolean {
  const mode = env().COOKIE_SECURE;
  if (mode === "true") return true;
  if (mode === "false") return false;
  try {
    return isHttpsRequest({
      protocol: getRequestUrl().protocol,
      header,
      trustProxy: env().TRUST_PROXY,
    });
  } catch {
    return env().NODE_ENV === "production";
  }
}

/** `__Host-` prefix (Secure, Path=/, no Domain) whenever we are on HTTPS. */
export const cookieName = () => (secureCookies() ? "__Host-vyora_sid" : "vyora_sid");

export function setSessionCookie(token: string, expiresAt: Date) {
  setCookie(cookieName(), token, {
    httpOnly: true,
    secure: secureCookies(),
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookie() {
  deleteCookie(cookieName(), {
    path: "/",
    secure: secureCookies(),
    httpOnly: true,
    sameSite: "lax",
  });
}

export function readSessionToken(): string | undefined {
  return getCookie(cookieName());
}

export async function clientIpHash(): Promise<string | null> {
  let socketIp: string | undefined;
  try {
    // Without xForwardedFor this is the TCP peer address, which a client cannot forge.
    socketIp = getRequestIP();
  } catch {
    socketIp = undefined;
  }
  const ip = resolveClientIp({ header, socketIp, trustProxy: env().TRUST_PROXY });
  return ip ? hmacHex(`ip:${ip}`) : null;
}

export function userAgent(): string | null {
  try {
    return getRequestHeader("user-agent") ?? null;
  } catch {
    return null;
  }
}

/** The signed-in actor for this request, or null. */
export async function getActor(): Promise<Actor | null> {
  const token = readSessionToken();
  if (!token) return null;
  const actor = await actorFromToken(token, await clientIpHash());
  // Sliding sessions: when the server extends the session, extend the cookie too,
  // otherwise an active user would still be signed out when the original cookie expires.
  if (actor?.renewedUntil) {
    try {
      setSessionCookie(token, actor.renewedUntil);
    } catch {
      /* outside a request (tests) */
    }
  }
  return actor;
}

export async function requireActor(): Promise<Actor> {
  const a = await getActor();
  if (!a) throw unauthenticated();
  return a;
}

export async function requirePermission(...anyOf: Permission[]): Promise<Actor> {
  const a = await requireActor();
  if (!a.mfaEnabled && mfaRequired())
    throw new AppError(
      "FORBIDDEN",
      "Set up two-step verification under My account before using the admin.",
    );
  if (!anyOf.some((p) => hasPermission(a.permissions, p))) throw forbidden();
  return a;
}

export function can(a: Actor, p: Permission) {
  return hasPermission(a.permissions, p);
}
