import { createFileRoute } from "@tanstack/react-router";
import { readMediaFile } from "@/server/modules/media.service.server";
import { log } from "@/server/lib/logger.server";

/** Serves uploaded images from object storage. Ids are immutable, so responses cache for a year. */
export const Route = createFileRoute("/media/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!/^[0-9a-f-]{36}$/.test(params.id)) return new Response("Not found", { status: 404 });
        try {
          const file = await readMediaFile(params.id);
          if (!file) return new Response("Not found", { status: 404 });
          return new Response(file.body as unknown as BodyInit, {
            headers: {
              "content-type": file.mimeType,
              "cache-control": "public, max-age=31536000, immutable",
              "x-content-type-options": "nosniff",
              "content-security-policy": "default-src 'none'",
            },
          });
        } catch (error) {
          log.error("media.read_failed", { id: params.id, error });
          return new Response("Unavailable", { status: 503 });
        }
      },
    },
  },
});
