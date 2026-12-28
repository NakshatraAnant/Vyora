import { and, inArray, isNull, lte, eq, or, sql, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import type { ImageDto } from "@/lib/media";
import { db } from "../db/client.server";
import { media } from "../db/schema";

export type MediaRow = typeof media.$inferSelect;

export const mediaRef = (m: Pick<MediaRow, "id" | "kind" | "bundledKey">) =>
  m.kind === "bundled" && m.bundledKey ? m.bundledKey : `media:${m.id}`;

/** Load media rows for a set of ids and map them to public image DTOs. */
export async function imagesById(
  ids: (string | null | undefined)[],
): Promise<Map<string, ImageDto>> {
  const unique = [...new Set(ids.filter((x): x is string => !!x))];
  const out = new Map<string, ImageDto>();
  if (!unique.length) return out;
  const rows = await db()
    .select({ id: media.id, kind: media.kind, bundledKey: media.bundledKey, alt: media.alt })
    .from(media)
    .where(and(inArray(media.id, unique), isNull(media.deletedAt)));
  for (const r of rows) out.set(r.id, { ref: mediaRef(r), alt: r.alt });
  return out;
}

export const FALLBACK_IMAGE: ImageDto = { ref: "living", alt: "" };

/** Public visibility: published, not soft-deleted, publish date reached (supports scheduling). */
export function publiclyVisible(cols: {
  publicationStatus: PgColumn;
  publishedAt: PgColumn;
  deletedAt?: PgColumn;
}): SQL {
  const parts: SQL[] = [
    eq(cols.publicationStatus, "published"),
    or(isNull(cols.publishedAt), lte(cols.publishedAt, new Date()))!,
  ];
  if (cols.deletedAt) parts.push(isNull(cols.deletedAt));
  return and(...parts)!;
}

export const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

/**
 * Soft-deleted records keep their row (audit, references) but give up their slug, so
 * the same URL can be reused for new content instead of failing with "slug already used".
 */
export const releaseSlug = (col: PgColumn) =>
  sql`${col} || '--deleted-' || substr(md5(random()::text), 1, 8)`;
