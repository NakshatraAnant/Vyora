import { createFileRoute } from "@tanstack/react-router";
import { hasPermission } from "@/lib/permissions";
import { actorFromToken } from "@/server/auth/auth.service.server";
import { env } from "@/server/env.server";
import { hmacHex } from "@/server/lib/crypto.server";
import { AppError } from "@/server/lib/errors";
import { log } from "@/server/lib/logger.server";
import { enforceRateLimit } from "@/server/lib/rate-limit.server";
import { uploadMedia } from "@/server/modules/media.service.server";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

function readCookie(req: Request, name: string) {
  const raw = req.headers.get("cookie") ?? "";
  for (const part of raw.split(/;\s*/)) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i) === name) return decodeURIComponent(part.slice(i + 1));
  }
  return undefined;
}

/**
 * Multipart image upload for the media library.
 * Checks: same-origin request (CSRF), valid session, media.write permission,
 * per-user rate limit, size limit, and content sniffing (JPEG/PNG/WebP only).
 */
export const Route = createFileRoute("/api/admin/media")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url);
        const origin = request.headers.get("origin");
        if (!origin || new URL(origin).host !== url.host)
          return json(403, { error: "Cross-site request blocked." });

        const token = readCookie(request, "__Host-vyora_sid") ?? readCookie(request, "vyora_sid");
        const ip =
          request.headers.get("cf-connecting-ip") ??
          request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
        const actor = token
          ? await actorFromToken(token, ip ? await hmacHex(`ip:${ip}`) : null)
          : null;
        if (!actor) return json(401, { error: "Please sign in to continue." });
        if (!hasPermission(actor.permissions, "media.write"))
          return json(403, { error: "You do not have permission to upload media." });

        try {
          await enforceRateLimit(
            `upload:${actor.id}`,
            60,
            3600,
            "Upload limit reached. Try again later.",
          );
          const len = Number(request.headers.get("content-length") ?? 0);
          if (len > env().MEDIA_MAX_BYTES + 64 * 1024)
            throw new AppError("VALIDATION", "That file is too large.");
          const form = await request.formData();
          const file = form.get("file");
          if (!(file instanceof File))
            throw new AppError("VALIDATION", "Choose an image to upload.");
          const item = await uploadMedia(
            actor,
            { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) },
            { alt: String(form.get("alt") ?? ""), folder: String(form.get("folder") ?? "general") },
          );
          return json(201, { item });
        } catch (e) {
          if (e instanceof AppError) return json(e.status, { error: e.message });
          log.error("media.upload_failed", { error: e, userId: actor.id });
          return json(500, { error: "Upload failed. Please try again." });
        }
      },
    },
  },
});
