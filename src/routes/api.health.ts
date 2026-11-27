import { createFileRoute } from "@tanstack/react-router";
import { sql } from "drizzle-orm";
import { db } from "@/server/db/client.server";

/** Liveness + database readiness probe for hosting/monitoring. Reveals no internals. */
export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        const started = Date.now();
        let database = "ok";
        try {
          await db().execute(sql`SELECT 1`);
        } catch {
          database = "unavailable";
        }
        return new Response(
          JSON.stringify({
            status: database === "ok" ? "ok" : "degraded",
            database,
            ms: Date.now() - started,
          }),
          {
            status: database === "ok" ? 200 : 503,
            headers: { "content-type": "application/json", "cache-control": "no-store" },
          },
        );
      },
    },
  },
});
