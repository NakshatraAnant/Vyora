/** Insights CMS: articles (draft / scheduled / published / archived), authors, related reading. */
import { and, asc, count, desc, eq, ilike, inArray, isNull, ne, or } from "drizzle-orm";
import type { z } from "zod";
import type { ImageDto } from "@/lib/media";
import { articleInput, authorInput } from "@/lib/schemas";
import type { Paged } from "@/lib/validation";
import { db } from "../db/client.server";
import { articleRelated, articles, authors, taxonomyTerms } from "../db/schema";
import type { Actor } from "../auth/types";
import { audit } from "../lib/audit.server";
import { assertPublishAllowed } from "../auth/policy";
import { AppError, isUniqueViolation } from "../lib/errors";
import { recordRevision } from "./revisions.service.server";
import { statusChange } from "./catalog.service.server";
import { FALLBACK_IMAGE, imagesById, iso, publiclyVisible, releaseSlug } from "./common.server";

export type PublicArticleCard = {
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  minutes: number;
  image: ImageDto;
  isSample: boolean;
  isFeatured: boolean;
  publishedAt: string | null;
};

export type PublicArticle = PublicArticleCard & {
  body: string;
  author: { name: string; roleTitle: string } | null;
  related: PublicArticleCard[];
  seoTitle: string;
  seoDescription: string;
  updatedAt: string;
};

async function cards(rows: (typeof articles.$inferSelect)[]): Promise<PublicArticleCard[]> {
  const [terms, imgs] = await Promise.all([
    db().select().from(taxonomyTerms).where(eq(taxonomyTerms.taxonomy, "article_category")),
    imagesById(rows.map((r) => r.coverId)),
  ]);
  const label = new Map(terms.map((t) => [t.id, t.label]));
  return rows.map((r) => ({
    slug: r.slug,
    title: r.title,
    category: (r.categoryId && label.get(r.categoryId)) || "",
    excerpt: r.excerpt,
    minutes: r.readingMinutes,
    image: (r.coverId && imgs.get(r.coverId)) || FALLBACK_IMAGE,
    isSample: r.isSample,
    isFeatured: r.isFeatured,
    publishedAt: iso(r.publishedAt),
  }));
}

/** Published articles, featured first, then newest. */
export async function publicArticles(opts: { category?: string | undefined; limit?: number } = {}) {
  let categoryId: string | undefined;
  if (opts.category) {
    const [t] = await db()
      .select()
      .from(taxonomyTerms)
      .where(
        and(
          eq(taxonomyTerms.taxonomy, "article_category"),
          or(eq(taxonomyTerms.label, opts.category), eq(taxonomyTerms.slug, opts.category)),
        ),
      );
    if (!t) return [];
    categoryId = t.id;
  }
  const rows = await db()
    .select()
    .from(articles)
    .where(
      and(publiclyVisible(articles), categoryId ? eq(articles.categoryId, categoryId) : undefined),
    )
    .orderBy(desc(articles.isFeatured), asc(articles.sortOrder), desc(articles.publishedAt))
    .limit(opts.limit ?? 100);
  return cards(rows);
}

export async function publicArticleCategories(): Promise<string[]> {
  const terms = await db()
    .select()
    .from(taxonomyTerms)
    .where(eq(taxonomyTerms.taxonomy, "article_category"))
    .orderBy(asc(taxonomyTerms.sortOrder), asc(taxonomyTerms.label));
  return terms.map((t) => t.label);
}

export async function publicArticle(slug: string): Promise<PublicArticle | null> {
  const [row] = await db()
    .select()
    .from(articles)
    .where(and(eq(articles.slug, slug), publiclyVisible(articles)))
    .limit(1);
  if (!row) return null;
  const [card] = await cards([row]);
  const [author] = row.authorId
    ? await db().select().from(authors).where(eq(authors.id, row.authorId))
    : [];
  const relIds = (
    await db()
      .select({ id: articleRelated.relatedId })
      .from(articleRelated)
      .where(eq(articleRelated.articleId, row.id))
  ).map((r) => r.id);
  let relatedRows = relIds.length
    ? await db()
        .select()
        .from(articles)
        .where(and(inArray(articles.id, relIds), publiclyVisible(articles)))
    : [];
  if (relatedRows.length < 3) {
    // Fill with the latest other published articles.
    const filler = await db()
      .select()
      .from(articles)
      .where(and(publiclyVisible(articles), ne(articles.id, row.id)))
      .orderBy(asc(articles.sortOrder), desc(articles.publishedAt))
      .limit(6);
    for (const f of filler)
      if (relatedRows.length < 3 && !relatedRows.some((r) => r.id === f.id)) relatedRows.push(f);
  }
  relatedRows = relatedRows.slice(0, 3);
  return {
    ...card!,
    body: row.body,
    author: author ? { name: author.name, roleTitle: author.roleTitle } : null,
    related: await cards(relatedRows),
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    updatedAt: row.updatedAt.toISOString(),
  };
}

// ───────────── admin ─────────────

export type AdminArticleRow = {
  id: string;
  slug: string;
  title: string;
  category: string;
  status: "draft" | "scheduled" | "published" | "archived";
  publishedAt: string | null;
  isFeatured: boolean;
  updatedAt: string;
};

export function effectiveStatus(s: string, publishedAt: Date | null): AdminArticleRow["status"] {
  if (s === "published" && publishedAt && publishedAt > new Date()) return "scheduled";
  return s as AdminArticleRow["status"];
}

export async function adminListArticles(q: {
  page: number;
  pageSize: number;
  q?: string | undefined;
  status?: string | undefined;
}): Promise<Paged<AdminArticleRow>> {
  const where = and(
    isNull(articles.deletedAt),
    q.status ? eq(articles.publicationStatus, q.status as "draft") : undefined,
    q.q ? or(ilike(articles.title, `%${q.q}%`), ilike(articles.excerpt, `%${q.q}%`)) : undefined,
  );
  const [rows, [total], terms] = await Promise.all([
    db()
      .select()
      .from(articles)
      .where(where)
      .orderBy(desc(articles.updatedAt))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize),
    db().select({ n: count() }).from(articles).where(where),
    db().select().from(taxonomyTerms).where(eq(taxonomyTerms.taxonomy, "article_category")),
  ]);
  const label = new Map(terms.map((t) => [t.id, t.label]));
  return {
    items: rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      title: r.title,
      category: (r.categoryId && label.get(r.categoryId)) || "—",
      status: effectiveStatus(r.publicationStatus, r.publishedAt),
      publishedAt: iso(r.publishedAt),
      isFeatured: r.isFeatured,
      updatedAt: r.updatedAt.toISOString(),
    })),
    total: total?.n ?? 0,
    page: q.page,
    pageSize: q.pageSize,
  };
}

export async function adminArticleOptions() {
  return db()
    .select({ id: articles.id, title: articles.title })
    .from(articles)
    .where(isNull(articles.deletedAt))
    .orderBy(asc(articles.title));
}

export async function adminGetArticle(id: string) {
  const [row] = await db()
    .select()
    .from(articles)
    .where(and(eq(articles.id, id), isNull(articles.deletedAt)));
  if (!row) throw new AppError("NOT_FOUND", "Article not found.");
  const rel = await db()
    .select({ id: articleRelated.relatedId })
    .from(articleRelated)
    .where(eq(articleRelated.articleId, id));
  return { ...row, relatedIds: rel.map((r) => r.id) };
}

export async function saveArticle(actor: Actor, input: z.output<typeof articleInput>) {
  const { id, relatedIds, publishedAt: publishedAtIso, ...data } = input;
  const requested = publishedAtIso ? new Date(publishedAtIso) : null;
  try {
    return await db().transaction(async (tx) => {
      let row: typeof articles.$inferSelect;
      if (id) {
        const [prev] = await tx
          .select()
          .from(articles)
          .where(and(eq(articles.id, id), isNull(articles.deletedAt)));
        if (!prev) throw new AppError("NOT_FOUND", "Article not found.");
        assertPublishAllowed(actor, prev.publicationStatus, data.publicationStatus);
        const relPrev = await tx
          .select({ id: articleRelated.relatedId })
          .from(articleRelated)
          .where(eq(articleRelated.articleId, id));
        const snapshot = { ...prev, relatedIds: relPrev.map((r) => r.id) };
        await recordRevision(actor, "article", id, snapshot, tx);
        const publishedAt =
          data.publicationStatus === "published"
            ? (requested ?? prev.publishedAt ?? new Date())
            : (requested ?? prev.publishedAt);
        [row] = (await tx
          .update(articles)
          .set({ ...data, publishedAt, updatedAt: new Date() })
          .where(eq(articles.id, id))
          .returning()) as [typeof articles.$inferSelect];
        const change = statusChange(prev.publicationStatus, data.publicationStatus);
        await audit(
          actor,
          {
            action: change.to === "published" ? "article.published" : "article.updated",
            entityType: "article",
            entityId: id,
            summary: data.title,
            metadata: change,
          },
          tx,
        );
      } else {
        assertPublishAllowed(actor, null, data.publicationStatus);
        const publishedAt =
          data.publicationStatus === "published" ? (requested ?? new Date()) : requested;
        [row] = (await tx
          .insert(articles)
          .values({ ...data, publishedAt, createdById: actor.id })
          .returning()) as [typeof articles.$inferSelect];
        await audit(
          actor,
          {
            action: "article.created",
            entityType: "article",
            entityId: row.id,
            summary: data.title,
          },
          tx,
        );
      }
      await tx.delete(articleRelated).where(eq(articleRelated.articleId, row.id));
      const rel = [...new Set(relatedIds)].filter((r) => r !== row.id);
      if (rel.length)
        await tx
          .insert(articleRelated)
          .values(rel.map((relatedId) => ({ articleId: row.id, relatedId })));
      return row;
    });
  } catch (e) {
    if (isUniqueViolation(e))
      throw new AppError("CONFLICT", "That slug is already used.", { slug: "Already in use" });
    throw e;
  }
}

export async function deleteArticle(actor: Actor, id: string) {
  const [row] = await db()
    .update(articles)
    .set({ deletedAt: new Date(), slug: releaseSlug(articles.slug), publicationStatus: "archived" })
    .where(and(eq(articles.id, id), isNull(articles.deletedAt)))
    .returning();
  if (!row) throw new AppError("NOT_FOUND", "Article not found.");
  await audit(actor, {
    action: "article.deleted",
    entityType: "article",
    entityId: id,
    summary: row.title,
  });
}

export async function listAuthors() {
  return db().select().from(authors).orderBy(asc(authors.name));
}

export async function saveAuthor(actor: Actor, input: z.output<typeof authorInput>) {
  const { id, ...data } = input;
  const [row] = id
    ? await db()
        .update(authors)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(authors.id, id))
        .returning()
    : await db().insert(authors).values(data).returning();
  if (!row) throw new AppError("NOT_FOUND", "Author not found.");
  await audit(actor, {
    action: id ? "author.updated" : "author.created",
    entityType: "author",
    entityId: row.id,
    summary: data.name,
  });
  return row;
}
