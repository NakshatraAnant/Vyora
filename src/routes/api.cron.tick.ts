import { timingSafeEqual } from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";
import { errorResponse, json } from "@/server/auth/request.server";
import { env } from "@/server/env.server";
import { sha256Hex } from "@/server/lib/crypto.server";
import { tick } from "@/server/modules/notifications.service.server";

/** Retries, reminders and housekeeping. Call every 5 minutes with `Authorization: Bearer $CRON_SECRET`. */
export const Route = createFileRoute("/api/cron/tick")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const secret = env().CRON_SECRET;
          if (!secret) return json(404, { error: "Not found." });
          const [a, b] = await Promise.all([
            sha256Hex(request.headers.get("authorization") ?? ""),
            sha256Hex(`Bearer ${secret}`),
          ]);
          if (!timingSafeEqual(Buffer.from(a), Buffer.from(b)))
            return json(401, { error: "Unauthorised." });
          return json(200, await tick());
        } catch (e) {
          return errorResponse(e, "cron.failed");
        }
      },
    },
  },
});
