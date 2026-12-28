/** Media library: uploads to object storage, metadata in Postgres, safe deletion. */
import { and, count, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import type { Paged } from "@/lib/validation";
import { db, rowsOf } from "../db/client.server";
import {
  articles,
  authors,
  landingPages,
  materials,
  media,
  portfolioProjectMedia,
  portfolioProjects,
  services,
  siteContent,
  verticals,
} from "../db/schema";
import { env } from "../env.server";
import type { Actor } from "../auth/types";
import { audit } from "../lib/audit.server";
import { AppError } from "../lib/errors";
import { sniffImage } from "../storage/image-sniff";
import { storage } from "../storage/storage.server";
import { mediaRef } from "./common.server";

export type MediaItem = {
  id: string;
  ref: string;
  kind: "bundled" | "upload";
  filename: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  alt: string;
  caption: string;
  folder: string;
  createdAt: string;
};

const toItem = (m: typeof media.$inferSelect): MediaItem => ({
  id: m.id,
  ref: mediaRef(m),
  kind: m.kind,
  filename: m.filename,
  mimeType: m.mimeType,
  sizeBytes: m.sizeBytes,
  width: m.width,
  height: m.height,
  alt: m.alt,
  caption: m.caption,
  folder: m.folder,
  createdAt: m.createdAt.toISOString(),
});

export async function listMedia(q: {
  page: number;
  pageSize: number;
  q?: string | undefined;
  folder?: string | undefined;
}): Promise<Paged<MediaItem>> {
  const where = and(
    isNull(media.deletedAt),
    q.folder ? eq(media.folder, q.folder) : undefined,
    q.q ? or(ilike(media.filename, `%${q.q}%`), ilike(media.alt, `%${q.q}%`)) : undefined,
  );
  const [rows, [total]] = await Promise.all([
    db()
      .select()
      .from(media)
      .where(where)
      .orderBy(desc(media.createdAt), media.filename)
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize),
    db().select({ n: count() }).from(media).where(where),
  ]);
  return { items: rows.map(toItem), total: total?.n ?? 0, page: q.page, pageSize: q.pageSize };
}

export async function mediaByIds(ids: string[]): Promise<MediaItem[]> {
  if (!ids.length) return [];
  const rows = await db()
    .select()
    .from(media)
    .where(and(inArray(media.id, ids), isNull(media.deletedAt)));
  return rows.map(toItem);
}

export async function mediaFolders(): Promise<string[]> {
  const rows = await db()
    .selectDistinct({ f: media.folder })
    .from(media)
    .where(isNull(media.deletedAt));
  return rows.map((r) => r.f).sort();
}

const FOLDER = /^[a-z0-9-]{1,40}$/;

export async function uploadMedia(
  actor: Actor,
  file: { name: string; bytes: Uint8Array },
  meta: { alt: string; folder: string },
): Promise<MediaItem> {
  const max = env().MEDIA_MAX_BYTES;
  if (file.bytes.byteLength === 0) throw new AppError("VALIDATION", "The file is empty.");
  if (file.bytes.byteLength > max)
    throw new AppError(
      "VALIDATION",
      `Images must be ${Math.round(max / 1024 / 1024)} MB or smaller.`,
    );
  const info = sniffImage(file.bytes);
  if (!info) throw new AppError("VALIDATION", "Only JPEG, PNG and WebP images are accepted.");
  if (info.width && info.height && (info.width > 12000 || info.height > 12000))
    throw new AppError("VALIDATION", "Image dimensions are too large (max 12,000 px).");
  const folder = FOLDER.test(meta.folder) ? meta.folder : "general";
  const id = crypto.randomUUID();
  const d = new Date();
  const storageKey = `uploads/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${id}.${info.ext}`;
  const filename =
    file.name
      .replace(/[^\w.\- ]+/g, "")
      .trim()
      .slice(0, 120) || `image.${info.ext}`;

  await storage().put(storageKey, file.bytes, info.mime);
  try {
    const [row] = await db()
      .insert(media)
      .values({
        id,
        kind: "upload",
        storageKey,
        filename,
        mimeType: info.mime,
        sizeBytes: file.bytes.byteLength,
        width: info.width,
        height: info.height,
        alt: meta.alt.trim().slice(0, 300),
        folder,
        createdById: actor.id,
      })
      .returning();
    await audit(actor, {
      action: "media.uploaded",
      entityType: "media",
      entityId: id,
      summary: filename,
    });
    return toItem(row!);
  } catch (e) {
    await storage()
      .delete(storageKey)
      .catch(() => {});
    throw e;
  }
}

export async function updateMedia(
  actor: Actor,
  id: string,
  patch: { alt: string; caption: string; folder: string },
) {
  const folder = FOLDER.test(patch.folder) ? patch.folder : "general";
  const [row] = await db()
    .update(media)
    .set({
      alt: patch.alt.trim().slice(0, 300),
      caption: patch.caption.trim().slice(0, 500),
      folder,
      updatedAt: new Date(),
    })
    .where(and(eq(media.id, id), isNull(media.deletedAt)))
    .returning();
  if (!row) throw new AppError("NOT_FOUND", "Media not found.");
  await audit(actor, {
    action: "media.updated",
    entityType: "media",
    entityId: id,
    summary: row.filename,
  });
  return toItem(row);
}

/** Where is this media used? Deletion is blocked while any reference remains. */
export async function mediaUsage(id: string): Promise<string[]> {
  const ref = `media:${id}`;
  const [v, s, p, g, m, au, ar, sc, cs, lp] = await Promise.all([
    db().select({ n: verticals.name }).from(verticals).where(eq(verticals.imageId, id)),
    db()
      .select({ n: services.title })
      .from(services)
      .where(and(eq(services.imageId, id), isNull(services.deletedAt))),
    db()
      .select({ n: portfolioProjects.title })
      .from(portfolioProjects)
      .where(and(eq(portfolioProjects.coverId, id), isNull(portfolioProjects.deletedAt))),
    db()
      .select({ n: portfolioProjects.title })
      .from(portfolioProjectMedia)
      .innerJoin(portfolioProjects, eq(portfolioProjects.id, portfolioProjectMedia.projectId))
      .where(and(eq(portfolioProjectMedia.mediaId, id), isNull(portfolioProjects.deletedAt))),
    db()
      .select({ n: materials.name })
      .from(materials)
      .where(and(eq(materials.imageId, id), isNull(materials.deletedAt))),
    db().select({ n: authors.name }).from(authors).where(eq(authors.avatarId, id)),
    db()
      .select({ n: articles.title })
      .from(articles)
      .where(and(eq(articles.coverId, id), isNull(articles.deletedAt))),
    db().execute(
      sql`SELECT key AS n FROM ${siteContent} WHERE value::text LIKE ${"%" + ref + "%"}`,
    ),
    db()
      .select({ n: portfolioProjects.title })
      .from(portfolioProjects)
      .where(
        and(
          isNull(portfolioProjects.deletedAt),
          sql`${portfolioProjects.caseStudy}::text LIKE ${"%" + id + "%"}`,
        ),
      ),
    db()
      .select({ n: landingPages.title })
      .from(landingPages)
      .where(and(eq(landingPages.imageId, id), isNull(landingPages.deletedAt))),
  ]);
  return [
    ...v.map((x) => `Vertical: ${x.n}`),
    ...s.map((x) => `Service: ${x.n}`),
    ...p.map((x) => `Project cover: ${x.n}`),
    ...g.map((x) => `Project gallery: ${x.n}`),
    ...m.map((x) => `Material: ${x.n}`),
    ...au.map((x) => `Author: ${x.n}`),
    ...ar.map((x) => `Article: ${x.n}`),
    ...cs.map((x) => `Case study: ${x.n}`),
    ...lp.map((x) => `Landing page: ${x.n}`),
    ...rowsOf<{ n: string }>(sc).map((x) => `Content block: ${x.n}`),
  ];
}

export async function deleteMedia(actor: Actor, id: string) {
  const [row] = await db()
    .select()
    .from(media)
    .where(and(eq(media.id, id), isNull(media.deletedAt)))
    .limit(1);
  if (!row) throw new AppError("NOT_FOUND", "Media not found.");
  if (row.kind === "bundled")
    throw new AppError(
      "CONFLICT",
      "Built-in site images are part of the website code and cannot be deleted here.",
    );
  const usage = await mediaUsage(id);
  if (usage.length)
    throw new AppError(
      "CONFLICT",
      `This image is still in use (${usage.slice(0, 3).join("; ")}${usage.length > 3 ? "…" : ""}). Replace it first.`,
    );
  await db().update(media).set({ deletedAt: new Date() }).where(eq(media.id, id));
  if (row.storageKey) await storage().delete(row.storageKey);
  await audit(actor, {
    action: "media.deleted",
    entityType: "media",
    entityId: id,
    summary: row.filename,
  });
}

/** Read an uploaded file for the public /media/:id route. */
export async function readMediaFile(id: string) {
  const [row] = await db()
    .select()
    .from(media)
    .where(and(eq(media.id, id), eq(media.kind, "upload"), isNull(media.deletedAt)))
    .limit(1);
  if (!row?.storageKey) return null;
  const obj = await storage().get(row.storageKey);
  if (!obj) return null;
  return { body: obj.body, mimeType: row.mimeType, filename: row.filename };
}
