/** Materials library and supplier master (foundation for VYORA Supply / procurement). */
import { and, asc, eq, isNull } from "drizzle-orm";
import type { z } from "zod";
import type { ImageDto } from "@/lib/media";
import { materialInput, supplierInput } from "@/lib/schemas";
import { db } from "../db/client.server";
import {
  materialProjects,
  materials,
  portfolioProjects,
  suppliers,
  taxonomyTerms,
} from "../db/schema";
import type { Actor } from "../auth/types";
import { audit } from "../lib/audit.server";
import { assertPublishAllowed } from "../auth/policy";
import { AppError, isUniqueViolation } from "../lib/errors";
import { recordRevision } from "./revisions.service.server";
import { statusChange } from "./catalog.service.server";
import { FALLBACK_IMAGE, imagesById, publiclyVisible, releaseSlug } from "./common.server";

export type PublicMaterial = {
  slug: string;
  name: string;
  category: string;
  origin: string;
  note: string;
  image: ImageDto;
  specifications: { label: string; value: string }[];
  applications: string[];
  finishes: string[];
  colours: string[];
  properties: string[];
  availability: "in_library" | "on_request" | "discontinued";
  relatedProjects: { slug: string; title: string }[];
};

export async function publicMaterials(): Promise<PublicMaterial[]> {
  const rows = await db()
    .select()
    .from(materials)
    .where(publiclyVisible(materials))
    .orderBy(asc(materials.sortOrder), asc(materials.name));
  const [imgs, terms, links] = await Promise.all([
    imagesById(rows.map((r) => r.imageId)),
    db().select().from(taxonomyTerms).where(eq(taxonomyTerms.taxonomy, "material_category")),
    db()
      .select({
        materialId: materialProjects.materialId,
        slug: portfolioProjects.slug,
        title: portfolioProjects.title,
      })
      .from(materialProjects)
      .innerJoin(portfolioProjects, eq(portfolioProjects.id, materialProjects.projectId))
      .where(publiclyVisible(portfolioProjects)),
  ]);
  const label = new Map(terms.map((t) => [t.id, t.label]));
  return rows.map((r) => ({
    slug: r.slug,
    name: r.name,
    category: (r.categoryId && label.get(r.categoryId)) || "",
    origin: r.origin,
    note: r.description,
    image: (r.imageId && imgs.get(r.imageId)) || FALLBACK_IMAGE,
    specifications: r.specifications,
    applications: r.applications,
    finishes: r.finishes,
    colours: r.colours,
    properties: r.properties,
    availability: r.availability,
    relatedProjects: links
      .filter((l) => l.materialId === r.id)
      .map(({ slug, title }) => ({ slug, title })),
  }));
}

export async function adminListMaterials() {
  return db()
    .select()
    .from(materials)
    .where(isNull(materials.deletedAt))
    .orderBy(asc(materials.sortOrder), asc(materials.name));
}

export async function adminGetMaterial(id: string) {
  const [row] = await db()
    .select()
    .from(materials)
    .where(and(eq(materials.id, id), isNull(materials.deletedAt)));
  if (!row) throw new AppError("NOT_FOUND", "Material not found.");
  const rel = await db()
    .select({ id: materialProjects.projectId })
    .from(materialProjects)
    .where(eq(materialProjects.materialId, id));
  return { ...row, relatedProjectIds: rel.map((r) => r.id) };
}

export async function saveMaterial(actor: Actor, input: z.output<typeof materialInput>) {
  const { id, relatedProjectIds, ...data } = input;
  try {
    return await db().transaction(async (tx) => {
      let row: typeof materials.$inferSelect;
      if (id) {
        const [prev] = await tx
          .select()
          .from(materials)
          .where(and(eq(materials.id, id), isNull(materials.deletedAt)));
        if (!prev) throw new AppError("NOT_FOUND", "Material not found.");
        assertPublishAllowed(actor, prev.publicationStatus, data.publicationStatus);
        const rel = await tx
          .select({ id: materialProjects.projectId })
          .from(materialProjects)
          .where(eq(materialProjects.materialId, id));
        const snapshot = { ...prev, relatedProjectIds: rel.map((r) => r.id) };
        await recordRevision(actor, "material", id, snapshot, tx);
        [row] = (await tx
          .update(materials)
          .set({
            ...data,
            publishedAt:
              data.publicationStatus === "published"
                ? (prev.publishedAt ?? new Date())
                : prev.publishedAt,
            updatedAt: new Date(),
          })
          .where(eq(materials.id, id))
          .returning()) as [typeof materials.$inferSelect];
        await audit(
          actor,
          {
            action: "material.updated",
            entityType: "material",
            entityId: id,
            summary: data.name,
            metadata: statusChange(prev.publicationStatus, data.publicationStatus),
          },
          tx,
        );
      } else {
        assertPublishAllowed(actor, null, data.publicationStatus);
        [row] = (await tx
          .insert(materials)
          .values({
            ...data,
            publishedAt: data.publicationStatus === "published" ? new Date() : null,
          })
          .returning()) as [typeof materials.$inferSelect];
        await audit(
          actor,
          {
            action: "material.created",
            entityType: "material",
            entityId: row.id,
            summary: data.name,
          },
          tx,
        );
      }
      await tx.delete(materialProjects).where(eq(materialProjects.materialId, row.id));
      if (relatedProjectIds.length)
        await tx
          .insert(materialProjects)
          .values(
            [...new Set(relatedProjectIds)].map((projectId) => ({ materialId: row.id, projectId })),
          );
      return row;
    });
  } catch (e) {
    if (isUniqueViolation(e))
      throw new AppError("CONFLICT", "That slug is already used.", { slug: "Already in use" });
    throw e;
  }
}

export async function deleteMaterial(actor: Actor, id: string) {
  const [row] = await db()
    .update(materials)
    .set({
      deletedAt: new Date(),
      slug: releaseSlug(materials.slug),
      publicationStatus: "archived",
    })
    .where(and(eq(materials.id, id), isNull(materials.deletedAt)))
    .returning();
  if (!row) throw new AppError("NOT_FOUND", "Material not found.");
  await audit(actor, {
    action: "material.deleted",
    entityType: "material",
    entityId: id,
    summary: row.name,
  });
}

export async function listSuppliers() {
  return db().select().from(suppliers).orderBy(asc(suppliers.name));
}

export async function saveSupplier(actor: Actor, input: z.output<typeof supplierInput>) {
  const { id, ...data } = input;
  const [row] = id
    ? await db()
        .update(suppliers)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(suppliers.id, id))
        .returning()
    : await db().insert(suppliers).values(data).returning();
  if (!row) throw new AppError("NOT_FOUND", "Supplier not found.");
  await audit(actor, {
    action: id ? "supplier.updated" : "supplier.created",
    entityType: "supplier",
    entityId: row.id,
    summary: data.name,
  });
  return row;
}
