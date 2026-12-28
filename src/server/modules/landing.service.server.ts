/** City and campaign landing pages. */
import { and, asc, eq, isNull } from "drizzle-orm";
import type { z } from "zod";
import type { landingInput } from "@/lib/schemas";
import type { ImageDto } from "@/lib/media";
import { db } from "../db/client.server";
import { landingPages, verticals } from "../db/schema";
import type { Actor } from "../auth/types";
import { assertPublishAllowed } from "../auth/policy";
import { audit } from "../lib/audit.server";
import { AppError, isUniqueViolation } from "../lib/errors";
import { FALLBACK_IMAGE, imagesById, publiclyVisible, releaseSlug } from "./common.server";
import { recordRevision } from "./revisions.service.server";

type Row = typeof landingPages.$inferSelect;
export type LandingView = {
  slug: string;
  title: string;
  titleAccent: string;
  city: string;
  intro: string;
  image: ImageDto;
  vertical: { name: string; to: string } | null;
  sections: { title: string; body: string }[];
  faqs: { question: string; answer: string }[];
  seoTitle: string;
  seoDescription: string;
};

async function toView(r: Row): Promise<LandingView> {
  const imgs = await imagesById([r.imageId]);
  const [v] = r.verticalId
    ? await db().select().from(verticals).where(eq(verticals.id, r.verticalId))
    : [];
  return {
    slug: r.slug,
    title: r.title,
    titleAccent: r.titleAccent,
    city: r.city,
    intro: r.intro,
    image: (r.imageId && imgs.get(r.imageId)) || FALLBACK_IMAGE,
    vertical: v ? { name: v.name, to: v.routePath } : null,
    sections: r.sections,
    faqs: r.faqs,
    seoTitle: r.seoTitle,
    seoDescription: r.seoDescription,
  };
}

export async function publicLandings() {
  const rows = await db()
    .select()
    .from(landingPages)
    .where(publiclyVisible(landingPages))
    .orderBy(asc(landingPages.sortOrder));
  const imgs = await imagesById(rows.map((r) => r.imageId));
  return rows.map((r) => ({
    slug: r.slug,
    title: r.title,
    titleAccent: r.titleAccent,
    city: r.city,
    image: (r.imageId && imgs.get(r.imageId)) || FALLBACK_IMAGE,
  }));
}

export async function publicLanding(slug: string) {
  const [r] = await db()
    .select()
    .from(landingPages)
    .where(and(eq(landingPages.slug, slug), publiclyVisible(landingPages)));
  return r ? toView(r) : null;
}

export async function previewLanding(id: string) {
  return toView(await adminGetLanding(id));
}

export async function adminListLandings() {
  return db()
    .select()
    .from(landingPages)
    .where(isNull(landingPages.deletedAt))
    .orderBy(asc(landingPages.sortOrder));
}

export async function adminGetLanding(id: string) {
  const [r] = await db()
    .select()
    .from(landingPages)
    .where(and(eq(landingPages.id, id), isNull(landingPages.deletedAt)));
  if (!r) throw new AppError("NOT_FOUND", "Page not found.");
  return r;
}

export async function saveLanding(actor: Actor, input: z.output<typeof landingInput>) {
  const { id, ...data } = input;
  const prev = id ? await adminGetLanding(id) : null;
  assertPublishAllowed(actor, prev?.publicationStatus, data.publicationStatus);
  const publishedAt =
    data.publicationStatus === "published"
      ? (prev?.publishedAt ?? new Date())
      : (prev?.publishedAt ?? null);
  try {
    return await db().transaction(async (tx) => {
      if (prev) await recordRevision(actor, "landing_page", prev.id, { ...prev }, tx);
      const [row] = prev
        ? await tx
            .update(landingPages)
            .set({ ...data, publishedAt, updatedAt: new Date() })
            .where(eq(landingPages.id, prev.id))
            .returning()
        : await tx
            .insert(landingPages)
            .values({ ...data, publishedAt })
            .returning();
      await audit(
        actor,
        {
          action: prev ? "landing.updated" : "landing.created",
          entityType: "landing_page",
          entityId: row!.id,
          summary: data.title,
          metadata: { from: prev?.publicationStatus ?? null, to: data.publicationStatus },
        },
        tx,
      );
      return row!;
    });
  } catch (e) {
    if (isUniqueViolation(e))
      throw new AppError("CONFLICT", "That slug is already used.", { slug: "Already in use" });
    throw e;
  }
}

export async function deleteLanding(actor: Actor, id: string) {
  const [row] = await db()
    .update(landingPages)
    .set({
      deletedAt: new Date(),
      slug: releaseSlug(landingPages.slug),
      publicationStatus: "archived",
    })
    .where(and(eq(landingPages.id, id), isNull(landingPages.deletedAt)))
    .returning();
  if (!row) throw new AppError("NOT_FOUND", "Page not found.");
  await audit(actor, {
    action: "landing.deleted",
    entityType: "landing_page",
    entityId: id,
    summary: row.title,
  });
}
