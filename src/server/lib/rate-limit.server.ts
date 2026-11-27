/**
 * Fixed-window rate limiter stored in Postgres, so limits hold across server
 * instances (edge workers keep no shared memory). One atomic upsert per check.
 */
import { sql } from "drizzle-orm";
import { db, rowsOf } from "../db/client.server";
import { AppError } from "./errors";

export async function hitRateLimit(key: string, limit: number, windowSeconds: number) {
  const result = await db().execute(sql`
    INSERT INTO rate_limits (key, window_start, count) VALUES (${key}, now(), 1)
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                   THEN 1 ELSE rate_limits.count + 1 END,
      window_start = CASE WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                   THEN now() ELSE rate_limits.window_start END
    RETURNING count`);
  const count = Number(rowsOf<{ count: number }>(result)[0]?.count ?? 0);
  return { allowed: count <= limit, count };
}

export async function enforceRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
  message = "Too many attempts. Please wait a few minutes and try again.",
) {
  const r = await hitRateLimit(key, limit, windowSeconds);
  if (!r.allowed) throw new AppError("RATE_LIMITED", message);
}

/** Housekeeping: drop windows older than a day. */
export async function pruneRateLimits() {
  await db().execute(sql`DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'`);
}
