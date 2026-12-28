/** Site settings and page copy (structured content blocks). */
import { eq, inArray } from "drizzle-orm";
import { BLOCKS, isBlockKey, type BlockKey, type BlockValue } from "@/content/blocks";
import { mergeWithDefaults, schemaFor } from "@/content/fields";
import { db } from "../db/client.server";
import { siteContent } from "../db/schema";
import type { Actor } from "../auth/types";
import { audit } from "../lib/audit.server";
import { AppError } from "../lib/errors";
import { recordRevision } from "./revisions.service.server";

export async function getBlocks<K extends BlockKey>(
  keys: K[],
): Promise<{ [P in K]: BlockValue<P> }> {
  const rows = keys.length
    ? await db().select().from(siteContent).where(inArray(siteContent.key, keys))
    : [];
  const byKey = new Map(rows.map((r) => [r.key, r.value]));
  const out = {} as { [P in K]: BlockValue<P> };
  for (const k of keys) {
    out[k] = mergeWithDefaults(byKey.get(k), BLOCKS[k].defaults) as BlockValue<typeof k>;
  }
  return out;
}

export async function getBlock<K extends BlockKey>(key: K): Promise<BlockValue<K>> {
  return (await getBlocks([key]))[key];
}

export async function saveBlock(actor: Actor, key: string, value: unknown) {
  if (!isBlockKey(key)) throw new AppError("NOT_FOUND", "Unknown content block.");
  const parsed = schemaFor(BLOCKS[key].spec.fields).parse(value);
  await recordRevision(
    actor,
    "site_content",
    key,
    (await getBlock(key)) as Record<string, unknown>,
  );
  await db()
    .insert(siteContent)
    .values({ key, value: parsed, updatedById: actor.id, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: siteContent.key,
      set: { value: parsed, updatedById: actor.id, updatedAt: new Date() },
    });
  await audit(actor, {
    action: "content.block_updated",
    entityType: "site_content",
    entityId: key,
    summary: `Updated ${BLOCKS[key].spec.label}`,
  });
  return parsed;
}

export async function resetBlock(actor: Actor, key: string) {
  if (!isBlockKey(key)) throw new AppError("NOT_FOUND", "Unknown content block.");
  await recordRevision(
    actor,
    "site_content",
    key,
    (await getBlock(key)) as Record<string, unknown>,
  );
  await db().delete(siteContent).where(eq(siteContent.key, key));
  await audit(actor, {
    action: "content.block_reset",
    entityType: "site_content",
    entityId: key,
    summary: `Reset ${BLOCKS[key].spec.label} to defaults`,
  });
}

export async function blockUpdatedAt(): Promise<Record<string, string>> {
  const rows = await db()
    .select({ key: siteContent.key, updatedAt: siteContent.updatedAt })
    .from(siteContent);
  return Object.fromEntries(rows.map((r) => [r.key, r.updatedAt.toISOString()]));
}
