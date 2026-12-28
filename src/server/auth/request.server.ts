/** Auth for raw HTTP routes (uploads, downloads), with the same rules as server functions. */
import { env, mfaRequired } from "../env.server";
import { resolveClientIp } from "../lib/client-ip";
import { hmacHex } from "../lib/crypto.server";
import { AppError, unauthenticated } from "../lib/errors";
import { log } from "../lib/logger.server";
import { actorFromToken } from "./auth.service.server";

export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

/** Origin header must parse and match this host or SITE_URL ("null" and garbage are rejected). */
export function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const h = new URL(origin).host;
    const site = env().SITE_URL;
    return h === new URL(request.url).host || (!!site && h === new URL(site).host);
  } catch {
    return false;
  }
}

function readCookie(req: Request, name: string) {
  for (const part of (req.headers.get("cookie") ?? "").split(/;\s*/)) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i) === name) return decodeURIComponent(part.slice(i + 1));
  }
  return undefined;
}

export async function requestIpHash(request: Request) {
  const ip = resolveClientIp({
    header: (n) => request.headers.get(n),
    socketIp: null,
    trustProxy: env().TRUST_PROXY,
  });
  return ip ? hmacHex(`ip:${ip}`) : null;
}

export async function requireRequestActor(request: Request) {
  const token = readCookie(request, "__Host-vyora_sid") ?? readCookie(request, "vyora_sid");
  const actor = token ? await actorFromToken(token, await requestIpHash(request)) : null;
  if (!actor) throw unauthenticated();
  if (!actor.mfaEnabled && mfaRequired())
    throw new AppError("FORBIDDEN", "Set up two-step verification first.");
  return actor;
}

export function errorResponse(e: unknown, event: string) {
  if (e instanceof AppError) return json(e.status, { error: e.message });
  log.error(event, { error: e });
  return json(500, { error: "Something went wrong. Please try again." });
}

/** The request's form, or a clear 4xx when the body isn't one. */
export async function readForm(request: Request): Promise<FormData> {
  try {
    return await request.formData();
  } catch {
    throw new AppError("VALIDATION", "Send the file as a form upload.");
  }
}
