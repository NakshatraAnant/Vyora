import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { withRequestConnection } from "./server/db/client.server";
import { env } from "./server/env.server";
import { headerOptionsFor } from "./server/lib/request-security.server";
import { applySecurityHeaders } from "./server/lib/security-headers";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

/** Safety net for responses that never reached the middleware in src/start.ts (error pages). */
function secured(request: Request, response: Response): Response {
  if (response.headers.has("x-content-type-options")) return response;
  const out = new Response(response.body, response);
  applySecurityHeaders(out.headers, null, headerOptionsFor(request));
  return out;
}

// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
let configLogged = false;
/** Refuse to run half-configured: one clear log line, and nothing about it to visitors. */
function configurationOk(): boolean {
  try {
    env();
    return true;
  } catch (error) {
    if (!configLogged) console.error(error instanceof Error ? error.message : error);
    configLogged = true;
    return false;
  }
}

export default {
  async fetch(request: Request, runtimeEnv: unknown, ctx: unknown) {
    if (!configurationOk())
      return new Response(renderErrorPage(), {
        status: 503,
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store",
          "retry-after": "60",
          "x-content-type-options": "nosniff",
          "x-frame-options": "DENY",
        },
      });
    try {
      return await withRequestConnection(ctx, async () => {
        const handler = await getServerEntry();
        const response = await handler.fetch(request, runtimeEnv, ctx);
        return secured(request, await normalizeCatastrophicSsrResponse(response));
      });
    } catch (error) {
      console.error(error);
      return secured(
        request,
        new Response(renderErrorPage(), {
          status: 500,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      );
    }
  },
};
