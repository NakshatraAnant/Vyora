/** Portfolio projects (public showcase) and shared taxonomy terms. */
import { and, asc, count, desc, eq, ilike, inArray, isNull, or } from "drizzle-orm";
import type { z } from "zod";
import type { ImageDto } from "@/lib/media";
import { projectInput, termInput } from "@/lib/schemas";
import type { Paged } from "@/lib/validation";
import { db } from "../db/client.server";
import {
  portfolioProjectMedia,
  portfolioProjects,
  PROJECT_TEMPLATES,
  taxonomyTerms,
  verticals,
} from "../db/schema";
import { caseStudyMediaIds, caseStudySchema } from "@/lib/case-study";
import { recordRevision } from "./revisions.service.server";
import type { Actor } from "../auth/types";
import { audit } from "../lib/audit.server";
import { assertPublishAllowed } from "../auth/policy";
import { AppError, forbidden, isUniqueViolation } from "../lib/errors";
import { hasPermission } from "@/lib/permissions";
import { FALLBACK_IMAGE, imagesById, publiclyVisible, releaseSlug } from "./common.server";
import { statusChange } from "./catalog.service.server";

export type ProjectNature = "concept" | "in_progress" | "completed";

export type PublicProjectCard = {
  slug: string;
  title: string;
  category: string;
  location: string;
  summary: string;
  nature: ProjectNature;
  image: ImageDto;
};

export type ProjectTemplate = (typeof PROJECT_TEMPLATES)[number];
export type PublicCaseStudy = {
  city: string;
  duration: string;
  budgetBand: string;
  scope: string[];
  concept: string;
  challenges: { challenge: string; solution: string }[];
  phases: { title: string; when: string; body: string }[];
  comparisons: {
    before: ImageDto;
    after: ImageDto;
    beforeLabel: string;
    afterLabel: string;
    caption: string;
  }[];
  floorPlans: ImageDto[];
  materialBoard: { name: string; use: string; image: ImageDto | null }[];
  videoUrl: string;
};

export type PublicProject = PublicProjectCard & {
  template: ProjectTemplate;
  caseStudy: PublicCaseStudy;
  related: PublicProjectCard[];
  narrative: string[];
  palette: string[];
  propertyType: string;
  areaSqft: number | null;
  designStyle: string;
  vertical: string | null;
  gallery: ImageDto[];
  seoTitle: string;
  seoDescription: string;
  next: { slug: string; title: string; image: ImageDto } | null;
};

export async function listTerms(
  taxonomy: "project_category" | "article_category" | "material_category",
) {
  return db()
    .select()
    .from(taxonomyTerms)
    .where(eq(taxonomyTerms.taxonomy, taxonomy))
    .orderBy(asc(taxonomyTerms.sortOrder), asc(taxonomyTerms.label));
}

/** Each taxonomy is owned by the module that uses it. */
const TERM_PERMISSION = {
  project_category: "portfolio.write",
  article_category: "insights.write",
  material_category: "materials.write",
} as const;

export async function saveTerm(actor: Actor, input: z.output<typeof termInput>) {
  const { id, ...data } = input;
  if (!hasPermission(actor.permissions, TERM_PERMISSION[data.taxonomy])) throw forbidden();
  try {
    const [row] = id
      ? await db()
          .update(taxonomyTerms)
          .set(data)
          // Scoped to the taxonomy so an id from another taxonomy cannot be edited through this one.
          .where(and(eq(taxonomyTerms.id, id), eq(taxonomyTerms.taxonomy, data.taxonomy)))
          .returning()
      : await db().insert(taxonomyTerms).values(data).returning();
    if (!row) throw new AppError("NOT_FOUND", "Category not found.");
    await audit(actor, {
      action: id ? "term.updated" : "term.created",
      entityType: "taxonomy_term",
      entityId: row.id,
      summary: `${data.taxonomy}: ${data.label}`,
    });
    return row;
  } catch (e) {
    if (isUniqueViolation(e))
      throw new AppError("CONFLICT", "That category already exists.", { slug: "Already in use" });
    throw e;
  }
}

async function cardsFor(rows: (typeof portfolioProjects.$inferSelect)[]) {
  const terms = await db()
    .select()
    .from(taxonomyTerms)
    .where(eq(taxonomyTerms.taxonomy, "project_category"));
  const termLabel = new Map(terms.map((t) => [t.id, t.label]));
  const imgs = await imagesById(rows.map((r) => r.coverId));
  return rows.map((r): PublicProjectCard => ({
    slug: r.slug,
    title: r.title,
    category: (r.categoryId && termLabel.get(r.categoryId)) || "",
    location: r.location,
    summary: r.summary,
    nature: r.projectNature,
    image: (r.coverId && imgs.get(r.coverId)) || FALLBACK_IMAGE,
  }));
}

export async function publicProjects(
  opts: { category?: string | undefined; featuredOnly?: boolean; limit?: number } = {},
) {
  let categoryId: string | undefined;
  if (opts.category) {
    const [t] = await db()
      .select()
      .from(taxonomyTerms)
      .where(
        and(
          eq(taxonomyTerms.taxonomy, "project_category"),
          or(eq(taxonomyTerms.label, opts.category), eq(taxonomyTerms.slug, opts.category)),
        ),
      );
    if (!t) return [];
    categoryId = t.id;
  }
  const rows = await db()
    .select()
    .from(portfolioProjects)
    .where(
      and(
        publiclyVisible(portfolioProjects),
        categoryId ? eq(portfolioProjects.categoryId, categoryId) : undefined,
        opts.featuredOnly ? eq(portfolioProjects.isFeatured, true) : undefined,
      ),
    )
    .orderBy(asc(portfolioProjects.sortOrder), desc(portfolioProjects.publishedAt))
    .limit(opts.limit ?? 100);
  return cardsFor(rows);
}

export async function publicProjectCategories(): Promise<string[]> {
  const terms = await listTerms("project_category");
  return terms.map((t) => t.label);
}

export async function publicProject(slug: string): Promise<PublicProject | null> {
  const [row] = await db()
    .select()
    .from(portfolioProjects)
    .where(and(eq(portfolioProjects.slug, slug), publiclyVisible(portfolioProjects)))
    .limit(1);
  return row ? projectView(row) : null;
}

/** Draft preview for editors: same view as the public page, whatever the status. */
export async function previewProject(id: string): Promise<PublicProject> {
  const { galleryIds: _g, ...row } = await adminGetProject(id);
  return projectView(row);
}

async function projectView(row: typeof portfolioProjects.$inferSelect): Promise<PublicProject> {
  const [card] = await cardsFor([row]);
  const gallery = await db()
    .select({ mediaId: portfolioProjectMedia.mediaId })
    .from(portfolioProjectMedia)
    .where(eq(portfolioProjectMedia.projectId, row.id))
    .orderBy(asc(portfolioProjectMedia.sortOrder));
  const cs = caseStudySchema.parse(row.caseStudy ?? {});
  const gImgs = await imagesById([...gallery.map((g) => g.mediaId), ...caseStudyMediaIds(cs)]);
  const image = (id: string | null) => (id ? (gImgs.get(id) ?? null) : null);
  const [vertical] = row.verticalId
    ? await db()
        .select({ name: verticals.name })
        .from(verticals)
        .where(eq(verticals.id, row.verticalId))
    : [];
  // Next project in the public ordering (wraps around).
  const all = await publicProjects();
  const idx = all.findIndex((p) => p.slug === row.slug);
  const nextCard = all.length > 1 ? all[(idx + 1) % all.length] : undefined;
  const others = all.filter((p) => p.slug !== row.slug && p.slug !== nextCard?.slug);
  const related = [
    ...others.filter((p) => p.category === card!.category),
    ...others.filter((p) => p.category !== card!.category),
  ].slice(0, 2);
  return {
    ...card!,
    template: row.template,
    related,
    caseStudy: {
      city: cs.city,
      duration: cs.duration,
      // Budgets are a client's private information until they agree to share them.
      budgetBand: cs.budgetAuthorised ? cs.budgetBand : "",
      scope: cs.scope,
      concept: cs.concept,
      challenges: cs.challenges,
      phases: cs.phases,
      comparisons: cs.comparisons.flatMap((c) => {
        const before = image(c.beforeId);
        const after = image(c.afterId);
        return before && after
          ? [
              {
                before,
                after,
                beforeLabel: c.beforeLabel || "Before",
                afterLabel: c.afterLabel || "After",
                caption: c.caption,
              },
            ]
          : [];
      }),
      floorPlans: cs.floorPlanIds.map(image).filter((x): x is ImageDto => !!x),
      materialBoard: cs.materialBoard.map((m) => ({
        name: m.name,
        use: m.use,
        image: image(m.imageId),
      })),
      videoUrl: cs.videoUrl,
    },
    narrative: row.narrative,
    palette: row.palette,
    propertyType: row.propertyType,
    areaSqft: row.areaSqft,
    designStyle: row.designStyle,
    vertical: vertical?.name ?? null,
    gallery: gallery.map((g) => gImgs.get(g.mediaId)).filter((x): x is ImageDto => !!x),
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    next: nextCard ? { slug: nextCard.slug, title: nextCard.title, image: nextCard.image } : null,
  };
}

// ───────────── admin ─────────────

export type AdminProjectRow = {
  id: string;
  slug: string;
  title: string;
  category: string;
  publicationStatus: string;
  projectNature: ProjectNature;
  isFeatured: boolean;
  updatedAt: string;
};

export async function adminListProjects(q: {
  page: number;
  pageSize: number;
  q?: string | undefined;
  status?: string | undefined;
}): Promise<Paged<AdminProjectRow>> {
  const where = and(
    isNull(portfolioProjects.deletedAt),
    q.status ? eq(portfolioProjects.publicationStatus, q.status as "draft") : undefined,
    q.q
      ? or(
          ilike(portfolioProjects.title, `%${q.q}%`),
          ilike(portfolioProjects.location, `%${q.q}%`),
        )
      : undefined,
  );
  const [rows, [total], terms] = await Promise.all([
    db()
      .select()
      .from(portfolioProjects)
      .where(where)
      .orderBy(asc(portfolioProjects.sortOrder), desc(portfolioProjects.updatedAt))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize),
    db().select({ n: count() }).from(portfolioProjects).where(where),
    listTerms("project_category"),
  ]);
  const label = new Map(terms.map((t) => [t.id, t.label]));
  return {
    items: rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      title: r.title,
      category: (r.categoryId && label.get(r.categoryId)) || "—",
      publicationStatus: r.publicationStatus,
      projectNature: r.projectNature,
      isFeatured: r.isFeatured,
      updatedAt: r.updatedAt.toISOString(),
    })),
    total: total?.n ?? 0,
    page: q.page,
    pageSize: q.pageSize,
  };
}

export async function adminProjectOptions() {
  return db()
    .select({ id: portfolioProjects.id, title: portfolioProjects.title })
    .from(portfolioProjects)
    .where(isNull(portfolioProjects.deletedAt))
    .orderBy(asc(portfolioProjects.title));
}

export async function adminGetProject(id: string) {
  const [row] = await db()
    .select()
    .from(portfolioProjects)
    .where(and(eq(portfolioProjects.id, id), isNull(portfolioProjects.deletedAt)));
  if (!row) throw new AppError("NOT_FOUND", "Project not found.");
  const g = await db()
    .select({ id: portfolioProjectMedia.mediaId })
    .from(portfolioProjectMedia)
    .where(eq(portfolioProjectMedia.projectId, id))
    .orderBy(asc(portfolioProjectMedia.sortOrder));
  return { ...row, galleryIds: g.map((x) => x.id) };
}

export async function saveProject(actor: Actor, input: z.output<typeof projectInput>) {
  const { id, galleryIds, ...data } = input;
  try {
    return await db().transaction(async (tx) => {
      let row: typeof portfolioProjects.$inferSelect;
      if (id) {
        const [prev] = await tx
          .select()
          .from(portfolioProjects)
          .where(and(eq(portfolioProjects.id, id), isNull(portfolioProjects.deletedAt)));
        if (!prev) throw new AppError("NOT_FOUND", "Project not found.");
        assertPublishAllowed(actor, prev.publicationStatus, data.publicationStatus);
        const g = await tx
          .select({ id: portfolioProjectMedia.mediaId })
          .from(portfolioProjectMedia)
          .where(eq(portfolioProjectMedia.projectId, id))
          .orderBy(asc(portfolioProjectMedia.sortOrder));
        const snapshot = { ...prev, galleryIds: g.map((x) => x.id) };
        await recordRevision(actor, "project", id, snapshot, tx);
        [row] = (await tx
          .update(portfolioProjects)
          .set({
            ...data,
            publishedAt:
              data.publicationStatus === "published"
                ? (prev.publishedAt ?? new Date())
                : prev.publishedAt,
            updatedAt: new Date(),
          })
          .where(eq(portfolioProjects.id, id))
          .returning()) as [typeof portfolioProjects.$inferSelect];
        const change = statusChange(prev.publicationStatus, data.publicationStatus);
        await audit(
          actor,
          {
            action: change.to === "published" ? "project.published" : "project.updated",
            entityType: "portfolio_project",
            entityId: id,
            summary: data.title,
            metadata: change,
          },
          tx,
        );
      } else {
        assertPublishAllowed(actor, null, data.publicationStatus);
        [row] = (await tx
          .insert(portfolioProjects)
          .values({
            ...data,
            publishedAt: data.publicationStatus === "published" ? new Date() : null,
            createdById: actor.id,
          })
          .returning()) as [typeof portfolioProjects.$inferSelect];
        await audit(
          actor,
          {
            action: "project.created",
            entityType: "portfolio_project",
            entityId: row.id,
            summary: data.title,
          },
          tx,
        );
      }
      await tx.delete(portfolioProjectMedia).where(eq(portfolioProjectMedia.projectId, row.id));
      const uniq = [...new Set(galleryIds)];
      if (uniq.length)
        await tx
          .insert(portfolioProjectMedia)
          .values(uniq.map((mediaId, i) => ({ projectId: row.id, mediaId, sortOrder: i })));
      return row;
    });
  } catch (e) {
    if (isUniqueViolation(e))
      throw new AppError("CONFLICT", "That slug is already used.", { slug: "Already in use" });
    throw e;
  }
}

export async function deleteProject(actor: Actor, id: string) {
  const [row] = await db()
    .update(portfolioProjects)
    .set({
      deletedAt: new Date(),
      slug: releaseSlug(portfolioProjects.slug),
      publicationStatus: "archived",
      updatedAt: new Date(),
    })
    .where(and(eq(portfolioProjects.id, id), isNull(portfolioProjects.deletedAt)))
    .returning();
  if (!row) throw new AppError("NOT_FOUND", "Project not found.");
  await audit(actor, {
    action: "project.deleted",
    entityType: "portfolio_project",
    entityId: id,
    summary: row.title,
  });
}

export async function projectIdsExist(ids: string[]) {
  if (!ids.length) return true;
  const rows = await db()
    .select({ id: portfolioProjects.id })
    .from(portfolioProjects)
    .where(inArray(portfolioProjects.id, ids));
  return rows.length === new Set(ids).size;
}
