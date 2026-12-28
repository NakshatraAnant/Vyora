import { AsyncLocalStorage } from "node:async_hooks";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import postgres from "postgres";
import { env } from "../env.server";
import { onWorkers } from "../lib/runtime.server";
import * as schema from "./schema";

/** Any Drizzle Postgres database bound to our schema (postgres.js in the app, PGlite in tests). */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
/** A transaction handle has the same query surface as the database. */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

type Connection = { db: Db; close: () => Promise<void> };
let shared: Connection | undefined;
let override: Db | undefined;

function connect(max: number): Connection {
  const client = postgres(env().DATABASE_URL, {
    max,
    idle_timeout: 20,
    connect_timeout: 10,
    // Prepared statements are not supported by transaction-mode poolers (PgBouncer, Supabase pooler, PGlite socket).
    prepare: false,
    onnotice: () => {},
  });
  return {
    db: drizzle(client, { schema }) as PostgresJsDatabase<typeof schema> as unknown as Db,
    close: () => client.end({ timeout: 5 }),
  };
}

const requestScope = new AsyncLocalStorage<{ connection?: Connection }>();

/**
 * Run one request with its own database connection where the platform requires it. On Workers a
 * connection opened by one request cannot be used by another: the query fails or hangs. Elsewhere
 * this does nothing and the shared pool is used.
 *
 * The connection closes once the response body has been sent, because pages stream while loading.
 */
export async function withRequestConnection(
  ctx: unknown,
  handle: () => Promise<Response>,
): Promise<Response> {
  if (!onWorkers) return handle();
  const scope: { connection?: Connection } = {};
  const close = () => {
    const closing = scope.connection?.close().catch(() => {});
    if (closing) (ctx as { waitUntil?: (p: Promise<unknown>) => void })?.waitUntil?.(closing);
  };
  let response: Response;
  try {
    response = await requestScope.run(scope, handle);
  } catch (error) {
    close();
    throw error;
  }
  if (!response.body) {
    close();
    return response;
  }
  return new Response(response.body.pipeThrough(new TransformStream({ flush: close })), response);
}

export function db(): Db {
  if (override) return override;
  const scope = requestScope.getStore();
  // A Worker may hold six connections per request; leave room for storage and email calls.
  if (scope) return (scope.connection ??= connect(Math.min(env().DATABASE_POOL_MAX, 3))).db;
  return (shared ??= connect(env().DATABASE_POOL_MAX)).db;
}

/** Tests inject an in-process PGlite database. */
export function setDbForTests(d: Db | undefined) {
  override = d;
}

export { schema };

/** Normalise `db.execute()` results across drivers (postgres.js returns an array; PGlite returns `{ rows }`). */
export function rowsOf<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  return ((result as { rows?: T[] })?.rows ?? []) as T[];
}
