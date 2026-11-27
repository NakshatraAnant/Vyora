import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import postgres from "postgres";
import { env } from "../env.server";
import * as schema from "./schema";

/** Any Drizzle Postgres database bound to our schema (postgres.js in the app, PGlite in tests). */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
/** A transaction handle has the same query surface as the database. */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

let instance: Db | undefined;
let override: Db | undefined;

export function db(): Db {
  if (override) return override;
  if (!instance) {
    const cfg = env();
    const client = postgres(cfg.DATABASE_URL, {
      max: cfg.DATABASE_POOL_MAX,
      idle_timeout: 20,
      connect_timeout: 10,
      // Prepared statements are not supported by transaction-mode poolers (PgBouncer, Supabase pooler, PGlite socket).
      prepare: false,
      onnotice: () => {},
    });
    instance = drizzle(client, { schema }) as PostgresJsDatabase<typeof schema> as unknown as Db;
  }
  return instance;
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
