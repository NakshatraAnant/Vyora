/** Builds the migrated + seeded database snapshot shared (by copy) with every test file. */
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { TestProject } from "vitest/node";
import type { Db } from "../server/db/client.server";
import * as schema from "../server/db/schema";
import { seed } from "../server/db/seed";

declare module "vitest" {
  export interface ProvidedContext {
    dbSnapshot: string;
  }
}

export default async function setup(project: TestProject) {
  const dir = await mkdtemp(path.join(tmpdir(), "vyora-test-"));
  const client = new PGlite();
  await migrate(drizzle(client), { migrationsFolder: "db/migrations" });
  await seed(drizzle(client, { schema }) as unknown as Db);
  const file = path.join(dir, "db.tar");
  await writeFile(file, Buffer.from(await (await client.dumpDataDir("none")).arrayBuffer()));
  await client.close();
  project.provide("dbSnapshot", file);
  return () => rm(dir, { recursive: true, force: true });
}
