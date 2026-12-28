import { createFileRoute } from "@tanstack/react-router";
import { hasPermission } from "@/lib/permissions";
import {
  errorResponse,
  isSameOrigin,
  json,
  readForm,
  requireRequestActor,
} from "@/server/auth/request.server";
import { env } from "@/server/env.server";
import { AppError } from "@/server/lib/errors";
import { enforceRateLimit } from "@/server/lib/rate-limit.server";
import { uploadMedia } from "@/server/modules/media.service.server";

/**
 * Multipart image upload for the media library.
 * Checks: same-origin request (CSRF), valid session, media.write permission,
 * per-user rate limit, size limit, and content sniffing (JPEG/PNG/WebP only).
 */
export const Route = createFileRoute("/api/admin/media")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!isSameOrigin(request)) return json(403, { error: "Cross-site request blocked." });
        try {
          const actor = await requireRequestActor(request);
          if (!hasPermission(actor.permissions, "media.write"))
            throw new AppError("FORBIDDEN", "You do not have permission to upload media.");
          await enforceRateLimit(
            `upload:${actor.id}`,
            60,
            3600,
            "Upload limit reached. Try again later.",
          );
          const len = Number(request.headers.get("content-length") ?? 0);
          if (len > env().MEDIA_MAX_BYTES + 64 * 1024)
            throw new AppError("VALIDATION", "That file is too large.");
          const form = await readForm(request);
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
          return errorResponse(e, "media.upload_failed");
        }
      },
    },
  },
});
