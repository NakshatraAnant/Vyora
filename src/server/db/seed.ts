/**
 * Idempotent seed: roles & permissions, lead pipeline stages, built-in media,
 * taxonomies and the original website content. Content tables are only seeded
 * when empty, so re-running never resurrects records an editor deleted.
 * An administrator is created only when SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD are set.
 */
import { count, eq, sql } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import type { ImgKey } from "@/assets/images";
import {
  articleCategories,
  articles as sampleArticles,
  materials as sampleMaterials,
  projectCategories,
  projects as sampleProjects,
  services as sampleServices,
} from "@/data/site";
import { CONCEPT_DETAILS, LANDINGS, MATERIAL_DETAILS, NEW_MATERIALS } from "@/data/expansion";
import { EMPTY_CASE_STUDY } from "@/lib/case-study";
import { DEFAULT_ROLES } from "@/lib/permissions";
import { slugify } from "@/lib/validation";
import type { Db } from "./client.server";
import * as s from "./schema";

const IMAGE_ALT: Record<ImgKey, string> = {
  heroVilla: "Concept visualisation of a contemporary travertine villa at dusk",
  living: "Concept living room with travertine and walnut",
  atelier: "Bespoke villa interior with onyx wall",
  workplace: "Contemporary headquarters workspace concept",
  bedroom: "Bedroom concept in natural textures",
  kitchen: "Designer kitchen with marble island",
  bathroom: "Stone bathroom concept",
  lobby: "Hotel lobby concept",
  restaurant: "Restaurant interior concept",
  courtyard: "Courtyard with stone jaali screen",
  marble: "Calacatta marble close-up",
  wood: "Walnut veneer with bronze inlay detail",
  lighting: "Bronze decorative lighting detail",
  wardrobe: "Fluted glass wardrobe concept",
  facade: "Fluted sandstone facade detail",
  boardroom: "Boardroom concept with stone and oak",
  materials: "Material samples arranged for specification",
  furniture: "Sculptural lounge chair",
  travertine: "Book-matched warm stone, close up",
  limestone: "Fluted sandstone in low sun",
  slate: "Dark grey veined stone, close up",
  leather: "Tan saddle leather on an oak chair",
  boucle: "Cream bouclé upholstery, close up",
  alabaster: "Alabaster pendant glowing against plaster",
  walnut: "Straight-grained walnut panelling",
  linen: "Linen sheers with daylight behind",
  jaali: "Pierced stone screen lit by evening sun",
  lineLiving: "Line drawing of a double-height living room",
  lineKitchen: "Line drawing of a kitchen with a stone island",
  lineHeroVilla: "Line drawing of a low villa beside a pool",
  lineWorkplace: "Line drawing of an open workplace",
};

/**
 * Pipeline stages follow the blueprint's CRM process (Chapter 16.5) with a
 * "Contacted" step for the 1-hour response SOP (Chapter 20.1). Editable in the admin.
 */
const LEAD_STATUSES = [
  { key: "new", label: "New", isDefault: true },
  { key: "contacted", label: "Contacted" },
  { key: "qualified", label: "Qualified" },
  { key: "consultation", label: "Consultation" },
  { key: "site_visit", label: "Site visit" },
  { key: "proposal", label: "Proposal" },
  { key: "negotiation", label: "Negotiation" },
  { key: "won", label: "Won", isClosed: true, isWon: true },
  { key: "lost", label: "Lost", isClosed: true },
];

const MATERIAL_CATEGORY: Record<string, string> = {
  "Natural Stone": "Stone & Surfaces",
  Marble: "Stone & Surfaces",
  Wood: "Wood & Veneers",
  Veneers: "Wood & Veneers",
  Metals: "Metals & Hardware",
  Hardware: "Metals & Hardware",
  Glass: "Glass",
  Textiles: "Textiles",
  Flooring: "Flooring",
  Lighting: "Lighting",
  Furniture: "Furniture",
  Finishes: "Finishes",
};

const VERTICALS = [
  {
    slug: "homes",
    routePath: "/homes",
    name: "VYORA Homes",
    img: "living" as ImgKey,
    availability: "launch" as const,
    publish: true,
    line: "Premium residential design and turnkey execution.",
    body: "Apartments, penthouses and family residences, designed with intent and delivered through one accountable team — from first sketch to final handover.",
  },
  {
    slug: "atelier",
    routePath: "/atelier",
    name: "VYORA Atelier",
    img: "atelier" as ImgKey,
    availability: "launch" as const,
    publish: true,
    line: "Bespoke luxury residences, villas and highly personalised environments.",
    body: "A curated, by-appointment practice for private villas and singular homes, where rare materials and custom craft are composed around a single client.",
  },
  {
    slug: "workplace",
    routePath: "/workplace",
    name: "VYORA Workplace",
    img: "workplace" as ImgKey,
    availability: "launch" as const,
    publish: true,
    line: "Commercial interiors, corporate offices and workplace design-and-build.",
    body: "Design-led workplaces delivered with technical coordination, programme discipline and quality management at every stage.",
  },
  {
    // Planned (blueprint: month 13+). Kept as an unpublished draft so it is never presented as operating.
    slug: "hospitality",
    routePath: "/what-we-do",
    name: "VYORA Hospitality",
    img: "lobby" as ImgKey,
    availability: "planned" as const,
    publish: false,
    line: "Boutique hotels, restaurants and lounges.",
    body: "A planned vertical, to be introduced only when the business is ready.",
  },
];

async function isEmpty(db: Db, table: PgTable) {
  const [r] = await db.select({ n: count() }).from(table);
  return Number(r?.n ?? 0) === 0;
}

export async function seed(
  db: Db,
  opts: {
    adminEmail?: string;
    adminPassword?: string;
    adminName?: string;
    hashPassword?: (p: string) => Promise<string>;
  } = {},
) {
  const log: string[] = [];

  // Roles & permissions (system roles are upserted; their permission sets are only set on creation).
  for (const r of DEFAULT_ROLES) {
    const [existing] = await db.select().from(s.roles).where(eq(s.roles.key, r.key));
    if (existing) continue;
    const [row] = await db
      .insert(s.roles)
      .values({ key: r.key, name: r.name, description: r.description, isSystem: true })
      .returning();
    if (r.key !== "super_admin" && r.permissions.length)
      await db
        .insert(s.rolePermissions)
        .values(r.permissions.map((permission) => ({ roleId: row!.id, permission })));
    log.push(`role ${r.key}`);
  }

  if (await isEmpty(db, s.leadStatuses)) {
    await db.insert(s.leadStatuses).values(
      LEAD_STATUSES.map((st, i) => ({
        key: st.key,
        label: st.label,
        sortOrder: (i + 1) * 10,
        isDefault: !!st.isDefault,
        isClosed: !!st.isClosed,
        isWon: !!st.isWon,
      })),
    );
    log.push("lead statuses");
  }

  // Built-in images: register once so they can be reused and given alt text; binaries stay in src/assets.
  // Keys mirror src/assets/images.ts (Record<ImgKey, …> keeps them in sync at compile time).
  for (const key of Object.keys(IMAGE_ALT) as ImgKey[]) {
    await db
      .insert(s.media)
      .values({
        kind: "bundled",
        bundledKey: key,
        filename: `${key}.jpg`,
        mimeType: "image/jpeg",
        alt: IMAGE_ALT[key],
        folder: "site",
      })
      .onConflictDoNothing({ target: s.media.bundledKey });
  }
  const mediaRows = await db
    .select({ id: s.media.id, key: s.media.bundledKey })
    .from(s.media)
    .where(eq(s.media.kind, "bundled"));
  const mediaId = (k: ImgKey) => mediaRows.find((m) => m.key === k)!.id;

  // Taxonomies
  const terms = async (
    taxonomy: "project_category" | "article_category" | "material_category",
    labels: string[],
  ) => {
    for (const [i, label] of labels.entries())
      await db
        .insert(s.taxonomyTerms)
        .values({ taxonomy, label, slug: slugify(label), sortOrder: (i + 1) * 10 })
        .onConflictDoNothing();
    const rows = await db
      .select()
      .from(s.taxonomyTerms)
      .where(eq(s.taxonomyTerms.taxonomy, taxonomy));
    return (label: string) => rows.find((r) => r.label === label)?.id ?? null;
  };
  const projectCat = await terms(
    "project_category",
    projectCategories.filter((c) => c !== "All"),
  );
  const articleCat = await terms(
    "article_category",
    articleCategories.filter((c) => c !== "All"),
  );
  const materialCat = await terms("material_category", [
    ...new Set(Object.values(MATERIAL_CATEGORY)),
  ]);

  const now = new Date();
  if (await isEmpty(db, s.verticals)) {
    await db.insert(s.verticals).values(
      VERTICALS.map((v, i) => ({
        slug: v.slug,
        name: v.name,
        line: v.line,
        body: v.body,
        routePath: v.routePath,
        availability: v.availability,
        imageId: mediaId(v.img),
        sortOrder: (i + 1) * 10,
        publicationStatus: v.publish ? ("published" as const) : ("draft" as const),
        publishedAt: v.publish ? now : null,
      })),
    );
    log.push("verticals");
  }
  const verticalRows = await db.select().from(s.verticals);
  const verticalId = (slug: string) => verticalRows.find((v) => v.slug === slug)?.id ?? null;

  if (await isEmpty(db, s.portfolioProjects)) {
    const verticalFor: Record<string, string> = {
      Residential: "homes",
      Luxury: "atelier",
      Workplace: "workplace",
    };
    for (const [i, p] of sampleProjects.entries()) {
      const [row] = await db
        .insert(s.portfolioProjects)
        .values({
          slug: p.slug,
          title: p.title,
          categoryId: projectCat(p.category),
          verticalId: verticalFor[p.category] ? verticalId(verticalFor[p.category]!) : null,
          summary: p.summary,
          narrative: p.narrative,
          location: p.location,
          palette: p.palette,
          projectNature: "concept",
          coverId: mediaId(p.img),
          isFeatured: i < 4,
          sortOrder: (i + 1) * 10,
          publicationStatus: "published",
          publishedAt: now,
        })
        .returning();
      await db
        .insert(s.portfolioProjectMedia)
        .values(
          p.gallery.map((k, j) => ({ projectId: row!.id, mediaId: mediaId(k), sortOrder: j })),
        );
    }
    log.push("portfolio projects (concepts)");
  }

  if (await isEmpty(db, s.services)) {
    const verticalForService: Record<string, string> = {
      residential: "homes",
      villas: "atelier",
      interiors: "homes",
      workplace: "workplace",
      renovation: "homes",
    };
    await db.insert(s.services).values(
      sampleServices.map((sv, i) => ({
        slug: sv.slug,
        title: sv.title,
        description: sv.description,
        scope: sv.scope,
        deliverables: sv.deliverables,
        relatedLabels: sv.related,
        availability: sv.status === "launch" ? ("launch" as const) : ("planned" as const),
        verticalId: verticalForService[sv.slug] ? verticalId(verticalForService[sv.slug]!) : null,
        imageId: mediaId(sv.img),
        sortOrder: (i + 1) * 10,
        publicationStatus: "published" as const,
        publishedAt: now,
      })),
    );
    log.push("services");
  }

  if (await isEmpty(db, s.materials)) {
    await db.insert(s.materials).values(
      sampleMaterials.map((m, i) => ({
        slug: slugify(m.name),
        name: m.name,
        categoryId: materialCat(MATERIAL_CATEGORY[m.name] ?? "Finishes"),
        origin: m.origin,
        description: m.note,
        imageId: mediaId(m.img),
        sortOrder: (i + 1) * 10,
        publicationStatus: "published" as const,
        publishedAt: now,
      })),
    );
    log.push("materials");
  }

  if (await isEmpty(db, s.articles)) {
    await db.insert(s.articles).values(
      sampleArticles.map((a, i) => ({
        slug: a.slug,
        title: a.title,
        categoryId: articleCat(a.category),
        coverId: mediaId(a.img),
        excerpt: a.excerpt,
        body: a.body.join("\n\n"),
        readingMinutes: a.minutes,
        isSample: true,
        isFeatured: i === 0,
        sortOrder: (i + 1) * 10,
        publicationStatus: "published" as const,
        // Stagger so "newest first" keeps the original order.
        publishedAt: new Date(now.getTime() - i * 60_000),
      })),
    );
    log.push("articles (sample editorial)");
  }

  if (await expand(db, { mediaId, materialCat, verticalId, now })) log.push("expansion content");

  // The lead reference sequence is owned by migrations and never reset here: rewinding it
  // would make the next enquiry reuse an existing VY-… reference.

  if (opts.adminEmail && opts.adminPassword && opts.hashPassword) {
    const [existing] = await db
      .select()
      .from(s.users)
      .where(sql`lower(${s.users.email}) = ${opts.adminEmail.toLowerCase()}`);
    if (!existing) {
      const [role] = await db.select().from(s.roles).where(eq(s.roles.key, "super_admin"));
      await db.insert(s.users).values({
        email: opts.adminEmail.toLowerCase(),
        name: opts.adminName ?? "Administrator",
        roleId: role!.id,
        passwordHash: await opts.hashPassword(opts.adminPassword),
      });
      log.push(`super admin ${opts.adminEmail}`);
    }
  }
  return log;
}

/**
 * Second content set. Runs once per database (recorded in site_content), so content that an
 * editor later changes or deletes never comes back. Existing records are only completed where
 * the new fields are still empty.
 */
const EXPANSION_KEY = "system.seed-expansion";
async function expand(
  db: Db,
  ctx: {
    mediaId: (k: ImgKey) => string;
    materialCat: (label: string) => string | null;
    verticalId: (slug: string) => string | null;
    now: Date;
  },
) {
  const [done] = await db.select().from(s.siteContent).where(eq(s.siteContent.key, EXPANSION_KEY));
  if (done) return false;
  const published = { publicationStatus: "published" as const, publishedAt: ctx.now };
  await db.transaction(async (tx) => {
    const projects = await tx.select().from(s.portfolioProjects);
    for (const p of projects) {
      const d = CONCEPT_DETAILS[p.slug];
      if (!d || p.projectNature !== "concept" || p.deletedAt || p.caseStudy.concept) continue;
      await tx
        .update(s.portfolioProjects)
        .set({
          template: d.template,
          propertyType: p.propertyType || d.propertyType,
          designStyle: p.designStyle || d.designStyle,
          caseStudy: {
            ...EMPTY_CASE_STUDY,
            concept: d.concept,
            scope: d.scope,
            challenges: d.challenges,
            materialBoard: d.board.map((b) => ({
              name: b.name,
              use: b.use,
              imageId: ctx.mediaId(b.image),
            })),
            comparisons: d.drawing
              ? [
                  {
                    beforeId: ctx.mediaId(d.drawing.line),
                    afterId: ctx.mediaId(d.drawing.image),
                    beforeLabel: "Line study",
                    afterLabel: "Visualisation",
                    caption: "The line study is traced from the concept visualisation.",
                  },
                ]
              : [],
          },
        })
        .where(eq(s.portfolioProjects.id, p.id));
    }

    for (const m of await tx.select().from(s.materials)) {
      const d = MATERIAL_DETAILS[m.slug];
      if (!d || m.applications.length || m.properties.length || m.finishes.length) continue;
      await tx.update(s.materials).set(d).where(eq(s.materials.id, m.id));
    }
    for (const [i, m] of NEW_MATERIALS.entries()) {
      const [row] = await tx
        .insert(s.materials)
        .values({
          slug: m.slug,
          name: m.name,
          categoryId: ctx.materialCat(m.category),
          origin: m.origin,
          description: m.note,
          imageId: ctx.mediaId(m.img),
          applications: m.applications,
          properties: m.properties,
          finishes: m.finishes,
          availability: "on_request",
          sortOrder: i + 1,
          ...published,
        })
        .onConflictDoNothing({ target: s.materials.slug })
        .returning();
      const linked = projects.filter((p) => m.projects.includes(p.slug));
      if (row && linked.length)
        await tx
          .insert(s.materialProjects)
          .values(linked.map((p) => ({ materialId: row.id, projectId: p.id })));
    }

    await tx
      .insert(s.landingPages)
      .values(
        LANDINGS.map((l, i) => ({
          slug: l.slug,
          title: l.title,
          titleAccent: l.titleAccent,
          city: l.city,
          verticalId: l.vertical ? ctx.verticalId(l.vertical) : null,
          intro: l.intro,
          imageId: ctx.mediaId(l.img),
          sections: l.sections,
          faqs: l.faqs,
          seoTitle: l.seoTitle,
          seoDescription: l.seoDescription,
          sortOrder: (i + 1) * 10,
          ...published,
        })),
      )
      .onConflictDoNothing({ target: s.landingPages.slug });
    await tx
      .insert(s.siteContent)
      .values({ key: EXPANSION_KEY, value: { appliedAt: ctx.now.toISOString() } });
  });
  return true;
}
