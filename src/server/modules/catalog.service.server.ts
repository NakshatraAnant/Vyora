/** Business verticals and services (public listing + admin management). */
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import type { z } from "zod";
import type { ImageDto } from "@/lib/media";
import { serviceInput, verticalInput } from "@/lib/schemas";
import { db } from "../db/client.server";
import { portfolioProjects, serviceProjects, services, verticals } from "../db/schema";
import type { Actor } from "../auth/types";
import { audit } from "../lib/audit.server";
import { assertPublishAllowed } from "../auth/policy";
import { AppError, isUniqueViolation } from "../lib/errors";
import { FALLBACK_IMAGE, imagesById, publiclyVisible, releaseSlug } from "./common.server";

export type PublicVertical = {
  slug: string;
  name: string;
  line: string;
  body: string;
  to: string;
  availability: "launch" | "planned";
  image: ImageDto;
};

export type PublicService = {
  slug: string;
  title: string;
  description: string;
  scope: string[];
  deliverables: string[];
  related: string[];
  availability: "launch" | "planned";
  image: ImageDto;
  relatedProjects: { slug: string; title: string }[];
};

export async function publicVerticals(): Promise<PublicVertical[]> {
  const rows = await db()
    .select()
    .from(verticals)
    .where(publiclyVisible(verticals))
    .orderBy(asc(verticals.sortOrder), asc(verticals.name));
  const imgs = await imagesById(rows.map((r) => r.imageId));
  return rows.map((r) => ({
    slug: r.slug,
    name: r.name,
    line: r.line,
    body: r.body,
    to: r.routePath,
    availability: r.availability,
    image: (r.imageId && imgs.get(r.imageId)) || FALLBACK_IMAGE,
  }));
}

export async function publicServices(): Promise<PublicService[]> {
  const rows = await db()
    .select()
    .from(services)
    .where(publiclyVisible(services))
    .orderBy(asc(services.sortOrder), asc(services.title));
  const imgs = await imagesById(rows.map((r) => r.imageId));
  const links = rows.length
    ? await db()
        .select({
          serviceId: serviceProjects.serviceId,
          slug: portfolioProjects.slug,
          title: portfolioProjects.title,
        })
        .from(serviceProjects)
        .innerJoin(portfolioProjects, eq(portfolioProjects.id, serviceProjects.projectId))
        .where(
          and(
            inArray(
              serviceProjects.serviceId,
              rows.map((r) => r.id),
            ),
            publiclyVisible(portfolioProjects),
          ),
        )
    : [];
  return rows.map((r) => ({
    slug: r.slug,
    title: r.title,
    description: r.description,
    scope: r.scope,
    deliverables: r.deliverables,
    related: r.relatedLabels,
    availability: r.availability,
    image: (r.imageId && imgs.get(r.imageId)) || FALLBACK_IMAGE,
    relatedProjects: links
      .filter((l) => l.serviceId === r.id)
      .map(({ slug, title }) => ({ slug, title })),
  }));
}

// ───────────── admin ─────────────

export async function adminListVerticals() {
  return db().select().from(verticals).orderBy(asc(verticals.sortOrder), asc(verticals.name));
}

export async function adminListServices() {
  return db()
    .select()
    .from(services)
    .where(isNull(services.deletedAt))
    .orderBy(asc(services.sortOrder), asc(services.title));
}

export async function adminGetService(id: string) {
  const [row] = await db()
    .select()
    .from(services)
    .where(and(eq(services.id, id), isNull(services.deletedAt)));
  if (!row) throw new AppError("NOT_FOUND", "Service not found.");
  const rel = await db()
    .select({ id: serviceProjects.projectId })
    .from(serviceProjects)
    .where(eq(serviceProjects.serviceId, id));
  return { ...row, relatedProjectIds: rel.map((r) => r.id) };
}

function publishedAtFor(status: string, prev: Date | null | undefined) {
  return status === "published" ? (prev ?? new Date()) : (prev ?? null);
}

export async function saveVertical(actor: Actor, input: z.output<typeof verticalInput>) {
  const { id, ...data } = input;
  try {
    if (id) {
      const [prev] = await db().select().from(verticals).where(eq(verticals.id, id));
      if (!prev) throw new AppError("NOT_FOUND", "Vertical not found.");
      assertPublishAllowed(actor, prev.publicationStatus, data.publicationStatus);
      const [row] = await db()
        .update(verticals)
        .set({
          ...data,
          publishedAt: publishedAtFor(data.publicationStatus, prev.publishedAt),
          updatedAt: new Date(),
        })
        .where(eq(verticals.id, id))
        .returning();
      await audit(actor, {
        action: "vertical.updated",
        entityType: "vertical",
        entityId: id,
        summary: data.name,
        metadata: statusChange(prev.publicationStatus, data.publicationStatus),
      });
      return row!;
    }
    assertPublishAllowed(actor, null, data.publicationStatus);
    const [row] = await db()
      .insert(verticals)
      .values({ ...data, publishedAt: publishedAtFor(data.publicationStatus, null) })
      .returning();
    await audit(actor, {
      action: "vertical.created",
      entityType: "vertical",
      entityId: row!.id,
      summary: data.name,
    });
    return row!;
  } catch (e) {
    if (isUniqueViolation(e))
      throw new AppError("CONFLICT", "That slug is already used.", { slug: "Already in use" });
    throw e;
  }
}

export async function saveService(actor: Actor, input: z.output<typeof serviceInput>) {
  const { id, relatedProjectIds, ...data } = input;
  try {
    return await db().transaction(async (tx) => {
      let row: typeof services.$inferSelect;
      if (id) {
        const [prev] = await tx
          .select()
          .from(services)
          .where(and(eq(services.id, id), isNull(services.deletedAt)));
        if (!prev) throw new AppError("NOT_FOUND", "Service not found.");
        assertPublishAllowed(actor, prev.publicationStatus, data.publicationStatus);
        [row] = (await tx
          .update(services)
          .set({
            ...data,
            publishedAt: publishedAtFor(data.publicationStatus, prev.publishedAt),
            updatedAt: new Date(),
          })
          .where(eq(services.id, id))
          .returning()) as [typeof services.$inferSelect];
        await audit(
          actor,
          {
            action: "service.updated",
            entityType: "service",
            entityId: id,
            summary: data.title,
            metadata: statusChange(prev.publicationStatus, data.publicationStatus),
          },
          tx,
        );
      } else {
        assertPublishAllowed(actor, null, data.publicationStatus);
        [row] = (await tx
          .insert(services)
          .values({ ...data, publishedAt: publishedAtFor(data.publicationStatus, null) })
          .returning()) as [typeof services.$inferSelect];
        await audit(
          actor,
          {
            action: "service.created",
            entityType: "service",
            entityId: row.id,
            summary: data.title,
          },
          tx,
        );
      }
      await tx.delete(serviceProjects).where(eq(serviceProjects.serviceId, row.id));
      if (relatedProjectIds.length)
        await tx
          .insert(serviceProjects)
          .values(
            [...new Set(relatedProjectIds)].map((projectId) => ({ serviceId: row.id, projectId })),
          );
      return row;
    });
  } catch (e) {
    if (isUniqueViolation(e))
      throw new AppError("CONFLICT", "That slug is already used.", { slug: "Already in use" });
    throw e;
  }
}

export async function deleteService(actor: Actor, id: string) {
  const [row] = await db()
    .update(services)
    .set({ deletedAt: new Date(), slug: releaseSlug(services.slug), publicationStatus: "archived" })
    .where(and(eq(services.id, id), isNull(services.deletedAt)))
    .returning();
  if (!row) throw new AppError("NOT_FOUND", "Service not found.");
  await audit(actor, {
    action: "service.deleted",
    entityType: "service",
    entityId: id,
    summary: row.title,
  });
}

export function statusChange(from: string, to: string) {
  return from === to ? {} : { from, to };
}
