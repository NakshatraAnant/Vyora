/** Version history: the previous state of a record is kept each time it is saved. */
import { and, desc, eq, notInArray } from "drizzle-orm";
import { db, type Tx } from "../db/client.server";
import { contentRevisions, users } from "../db/schema";
import type { Actor } from "../auth/types";
import { AppError } from "../lib/errors";

export type RevisionType = "site_content" | "project" | "article" | "material" | "landing_page";
const KEEP = 25;

export async function recordRevision(
  actor: Actor,
  entityType: RevisionType,
  entityId: string,
  snapshot: Record<string, unknown>,
  tx?: Tx,
) {
  const q = tx ?? db();
  await q.insert(contentRevisions).values({ entityType, entityId, snapshot, savedById: actor.id });
  const keep = await q
    .select({ id: contentRevisions.id })
    .from(contentRevisions)
    .where(
      and(eq(contentRevisions.entityType, entityType), eq(contentRevisions.entityId, entityId)),
    )
    .orderBy(desc(contentRevisions.createdAt))
    .limit(KEEP);
  await q.delete(contentRevisions).where(
    and(
      eq(contentRevisions.entityType, entityType),
      eq(contentRevisions.entityId, entityId),
      notInArray(
        contentRevisions.id,
        keep.map((k) => k.id),
      ),
    ),
  );
}

export async function listRevisions(entityType: RevisionType, entityId: string) {
  const rows = await db()
    .select({ id: contentRevisions.id, at: contentRevisions.createdAt, by: users.name })
    .from(contentRevisions)
    .leftJoin(users, eq(users.id, contentRevisions.savedById))
    .where(
      and(eq(contentRevisions.entityType, entityType), eq(contentRevisions.entityId, entityId)),
    )
    .orderBy(desc(contentRevisions.createdAt));
  return rows.map((r) => ({ id: r.id, at: r.at.toISOString(), by: r.by }));
}

export async function getRevision(id: string) {
  const [r] = await db().select().from(contentRevisions).where(eq(contentRevisions.id, id));
  if (!r) throw new AppError("NOT_FOUND", "That version no longer exists.");
  return r;
}
