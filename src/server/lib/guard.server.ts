/**
 * Server-function guard: authenticate, check permissions, validate input, run.
 * Used inside every admin server-function handler, so the check happens on the
 * server for every call regardless of what the UI shows.
 */
import type { z } from "zod";
import type { Permission } from "@/lib/permissions";
import { requirePermission } from "../auth/context.server";
import type { Actor } from "../auth/types";
import { run } from "./run.server";

export function guarded<S extends z.ZodTypeAny, R>(
  anyOf: Permission[],
  schema: S,
  raw: unknown,
  fn: (actor: Actor, data: z.output<S>) => Promise<R>,
): Promise<R> {
  return run(async () => {
    const actor = await requirePermission(...anyOf);
    return fn(actor, schema.parse(raw) as z.output<S>);
  });
}

export { assertPublishAllowed } from "../auth/policy";
