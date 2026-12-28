/** Admin API: website content, catalogue, portfolio, materials, insights, media, taxonomy. */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { BLOCKS, BLOCK_KEYS } from "@/content/blocks";
import {
  articleInput,
  authorInput,
  materialInput,
  projectInput,
  landingInput,
  serviceInput,
  supplierInput,
  termInput,
  verticalInput,
  type ArticleInput,
  type LandingInput,
  type MaterialInput,
  type ProjectInput,
  type ServiceInput,
  type VerticalInput,
} from "@/lib/schemas";
import { pageQuery, type Json } from "@/lib/validation";
import type { BlockSpec } from "@/content/fields";
import { guarded } from "@/server/lib/guard.server";
import {
  adminGetService,
  adminListServices,
  adminListVerticals,
  deleteService,
  saveService,
  saveVertical,
} from "@/server/modules/catalog.service.server";
import {
  blockUpdatedAt,
  getBlocks,
  resetBlock,
  saveBlock,
} from "@/server/modules/content.service.server";
import {
  adminArticleOptions,
  adminGetArticle,
  adminListArticles,
  deleteArticle,
  effectiveStatus,
  listAuthors,
  saveArticle,
  saveAuthor,
} from "@/server/modules/insights.service.server";
import {
  adminGetLanding,
  adminListLandings,
  deleteLanding,
  previewLanding,
  saveLanding,
} from "@/server/modules/landing.service.server";
import { getRevision, listRevisions } from "@/server/modules/revisions.service.server";
import {
  adminGetMaterial,
  adminListMaterials,
  deleteMaterial,
  listSuppliers,
  saveMaterial,
  saveSupplier,
} from "@/server/modules/materials.service.server";
import {
  deleteMedia,
  listMedia,
  mediaByIds,
  mediaFolders,
  mediaUsage,
  updateMedia,
} from "@/server/modules/media.service.server";
import {
  adminGetProject,
  adminListProjects,
  adminProjectOptions,
  deleteProject,
  listTerms,
  previewProject,
  saveProject,
  saveTerm,
} from "@/server/modules/portfolio.service.server";

const idInput = z.object({ id: z.string().uuid() });
const statusFilter = pageQuery.extend({
  status: z.enum(["draft", "published", "archived"]).optional(),
});
const iso = (d: Date | null) => (d ? d.toISOString() : null);

// ───────── content blocks ─────────
export const adminListBlocks = createServerFn({ method: "GET" }).handler(() =>
  guarded(["content.read"], z.unknown(), undefined, async () => {
    const updated = await blockUpdatedAt();
    return BLOCK_KEYS.map((k) => ({
      key: k,
      label: BLOCKS[k].spec.label,
      group: BLOCKS[k].spec.group,
      description: (BLOCKS[k].spec as BlockSpec).description ?? "",
      updatedAt: updated[k] ?? null,
    }));
  }),
);

export const adminGetBlock = createServerFn({ method: "GET" })
  .inputValidator((d: { key: string }) => d)
  .handler(({ data }) =>
    guarded(
      ["content.read"],
      z.object({ key: z.enum(BLOCK_KEYS as [string, ...string[]]) }),
      data,
      async (_a, d) => {
        const key = d.key as (typeof BLOCK_KEYS)[number];
        const value = (await getBlocks([key]))[key];
        return {
          key,
          spec: BLOCKS[key].spec as BlockSpec,
          value: value as unknown as Record<string, Json>,
          defaults: BLOCKS[key].defaults as unknown as Record<string, Json>,
        };
      },
    ),
  );

export const adminSaveBlock = createServerFn({ method: "POST" })
  .inputValidator((d: { key: string; value: Record<string, Json> }) => d)
  .handler(({ data }) =>
    guarded(
      ["site.write"],
      z.object({ key: z.string().max(60), value: z.record(z.string(), z.unknown()) }),
      data,
      async (a, d) => (await saveBlock(a, d.key, d.value)) as Record<string, Json>,
    ),
  );

export const adminResetBlock = createServerFn({ method: "POST" })
  .inputValidator((d: { key: string }) => d)
  .handler(({ data }) =>
    guarded(["site.write"], z.object({ key: z.string().max(60) }), data, async (a, d) => {
      await resetBlock(a, d.key);
      return { ok: true };
    }),
  );

// ───────── verticals & services ─────────
export const adminVerticals = createServerFn({ method: "GET" }).handler(() =>
  guarded(["content.read"], z.unknown(), undefined, async () =>
    (await adminListVerticals()).map((v) => ({
      ...v,
      publishedAt: iso(v.publishedAt),
      createdAt: v.createdAt.toISOString(),
      updatedAt: v.updatedAt.toISOString(),
    })),
  ),
);
export const adminSaveVertical = createServerFn({ method: "POST" })
  .inputValidator((d: VerticalInput) => d)
  .handler(({ data }) =>
    guarded(["catalog.write"], verticalInput, data, async (a, d) => ({
      id: (await saveVertical(a, d)).id,
    })),
  );

export const adminServices = createServerFn({ method: "GET" }).handler(() =>
  guarded(["content.read"], z.unknown(), undefined, async () =>
    (await adminListServices()).map((s) => ({
      id: s.id,
      slug: s.slug,
      title: s.title,
      availability: s.availability,
      publicationStatus: s.publicationStatus,
      sortOrder: s.sortOrder,
      updatedAt: s.updatedAt.toISOString(),
    })),
  ),
);
export const adminService = createServerFn({ method: "GET" })
  .inputValidator((d: { id: string }) => d)
  .handler(({ data }) =>
    guarded(["content.read"], idInput, data, async (_a, d) => {
      const s = await adminGetService(d.id);
      return {
        ...s,
        publishedAt: iso(s.publishedAt),
        createdAt: s.createdAt.toISOString(),
        updatedAt: s.updatedAt.toISOString(),
        deletedAt: null,
      };
    }),
  );
export const adminSaveService = createServerFn({ method: "POST" })
  .inputValidator((d: ServiceInput) => d)
  .handler(({ data }) =>
    guarded(["catalog.write"], serviceInput, data, async (a, d) => ({
      id: (await saveService(a, d)).id,
    })),
  );
export const adminDeleteService = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => d)
  .handler(({ data }) =>
    guarded(["catalog.write"], idInput, data, async (a, d) => {
      await deleteService(a, d.id);
      return { ok: true };
    }),
  );

// ───────── portfolio ─────────
export const adminProjects = createServerFn({ method: "GET" })
  .inputValidator((d: z.input<typeof statusFilter>) => d)
  .handler(({ data }) =>
    guarded(["content.read"], statusFilter, data, (_a, q) => adminListProjects(q)),
  );
export const adminProject = createServerFn({ method: "GET" })
  .inputValidator((d: { id: string }) => d)
  .handler(({ data }) =>
    guarded(["content.read"], idInput, data, async (_a, d) => {
      const p = await adminGetProject(d.id);
      return {
        ...p,
        publishedAt: iso(p.publishedAt),
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
        deletedAt: null,
      };
    }),
  );
export const adminSaveProject = createServerFn({ method: "POST" })
  .inputValidator((d: ProjectInput) => d)
  .handler(({ data }) =>
    guarded(["portfolio.write"], projectInput, data, async (a, d) => ({
      id: (await saveProject(a, d)).id,
    })),
  );
export const adminDeleteProject = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => d)
  .handler(({ data }) =>
    guarded(["portfolio.write"], idInput, data, async (a, d) => {
      await deleteProject(a, d.id);
      return { ok: true };
    }),
  );
export const adminProjectOptionsFn = createServerFn({ method: "GET" }).handler(() =>
  guarded(["content.read"], z.unknown(), undefined, () => adminProjectOptions()),
);

// ───────── taxonomy ─────────
const taxonomy = z.object({
  taxonomy: z.enum(["project_category", "article_category", "material_category"]),
});
export const adminTerms = createServerFn({ method: "GET" })
  .inputValidator((d: z.input<typeof taxonomy>) => d)
  .handler(({ data }) =>
    guarded(["content.read"], taxonomy, data, async (_a, d) =>
      (await listTerms(d.taxonomy)).map((t) => ({
        id: t.id,
        label: t.label,
        slug: t.slug,
        sortOrder: t.sortOrder,
      })),
    ),
  );
export const adminSaveTerm = createServerFn({ method: "POST" })
  .inputValidator((d: z.input<typeof termInput>) => d)
  .handler(({ data }) =>
    guarded(
      ["portfolio.write", "insights.write", "materials.write"],
      termInput,
      data,
      async (a, d) => ({ id: (await saveTerm(a, d)).id }),
    ),
  );

// ───────── materials & suppliers ─────────
export const adminMaterials = createServerFn({ method: "GET" }).handler(() =>
  guarded(["content.read"], z.unknown(), undefined, async () =>
    (await adminListMaterials()).map((m) => ({
      id: m.id,
      slug: m.slug,
      name: m.name,
      availability: m.availability,
      publicationStatus: m.publicationStatus,
      sortOrder: m.sortOrder,
      updatedAt: m.updatedAt.toISOString(),
    })),
  ),
);
export const adminMaterial = createServerFn({ method: "GET" })
  .inputValidator((d: { id: string }) => d)
  .handler(({ data }) =>
    guarded(["content.read"], idInput, data, async (_a, d) => {
      const m = await adminGetMaterial(d.id);
      return {
        ...m,
        publishedAt: iso(m.publishedAt),
        createdAt: m.createdAt.toISOString(),
        updatedAt: m.updatedAt.toISOString(),
        deletedAt: null,
      };
    }),
  );
export const adminSaveMaterial = createServerFn({ method: "POST" })
  .inputValidator((d: MaterialInput) => d)
  .handler(({ data }) =>
    guarded(["materials.write"], materialInput, data, async (a, d) => ({
      id: (await saveMaterial(a, d)).id,
    })),
  );
export const adminDeleteMaterial = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => d)
  .handler(({ data }) =>
    guarded(["materials.write"], idInput, data, async (a, d) => {
      await deleteMaterial(a, d.id);
      return { ok: true };
    }),
  );
export const adminSuppliers = createServerFn({ method: "GET" }).handler(() =>
  guarded(["content.read"], z.unknown(), undefined, async () =>
    (await listSuppliers()).map((s) => ({
      ...s,
      createdAt: s.createdAt.toISOString(),
      updatedAt: s.updatedAt.toISOString(),
    })),
  ),
);
export const adminSaveSupplier = createServerFn({ method: "POST" })
  .inputValidator((d: z.input<typeof supplierInput>) => d)
  .handler(({ data }) =>
    guarded(["materials.write"], supplierInput, data, async (a, d) => ({
      id: (await saveSupplier(a, d)).id,
    })),
  );

// ───────── insights ─────────
export const adminArticles = createServerFn({ method: "GET" })
  .inputValidator((d: z.input<typeof statusFilter>) => d)
  .handler(({ data }) =>
    guarded(["content.read"], statusFilter, data, (_a, q) => adminListArticles(q)),
  );
export const adminArticle = createServerFn({ method: "GET" })
  .inputValidator((d: { id: string }) => d)
  .handler(({ data }) =>
    guarded(["content.read"], idInput, data, async (_a, d) => {
      const r = await adminGetArticle(d.id);
      return {
        ...r,
        effectiveStatus: effectiveStatus(r.publicationStatus, r.publishedAt),
        publishedAt: iso(r.publishedAt),
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
        deletedAt: null,
      };
    }),
  );
export const adminSaveArticle = createServerFn({ method: "POST" })
  .inputValidator((d: ArticleInput) => d)
  .handler(({ data }) =>
    guarded(["insights.write"], articleInput, data, async (a, d) => ({
      id: (await saveArticle(a, d)).id,
    })),
  );
export const adminDeleteArticle = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => d)
  .handler(({ data }) =>
    guarded(["insights.write"], idInput, data, async (a, d) => {
      await deleteArticle(a, d.id);
      return { ok: true };
    }),
  );
export const adminArticleOptionsFn = createServerFn({ method: "GET" }).handler(() =>
  guarded(["content.read"], z.unknown(), undefined, () => adminArticleOptions()),
);
export const adminAuthors = createServerFn({ method: "GET" }).handler(() =>
  guarded(["content.read"], z.unknown(), undefined, async () =>
    (await listAuthors()).map((a) => ({
      id: a.id,
      name: a.name,
      roleTitle: a.roleTitle,
      bio: a.bio,
      avatarId: a.avatarId,
    })),
  ),
);
export const adminSaveAuthor = createServerFn({ method: "POST" })
  .inputValidator((d: z.input<typeof authorInput>) => d)
  .handler(({ data }) =>
    guarded(["insights.write"], authorInput, data, async (a, d) => ({
      id: (await saveAuthor(a, d)).id,
    })),
  );

// ───────── landing pages ─────────
export const adminLandings = createServerFn({ method: "GET" }).handler(() =>
  guarded(["content.read"], z.unknown(), undefined, async () =>
    (await adminListLandings()).map((p) => ({
      id: p.id,
      slug: p.slug,
      title: `${p.title} ${p.titleAccent}`.trim(),
      city: p.city,
      publicationStatus: p.publicationStatus,
      updatedAt: p.updatedAt.toISOString(),
    })),
  ),
);
export const adminLanding = createServerFn({ method: "GET" })
  .inputValidator((d: { id: string }) => d)
  .handler(({ data }) =>
    guarded(["content.read"], idInput, data, async (_a, d) => {
      const {
        publishedAt: _p,
        createdAt: _c,
        updatedAt: _u,
        deletedAt: _d,
        ...rest
      } = await adminGetLanding(d.id);
      return rest;
    }),
  );
export const adminSaveLanding = createServerFn({ method: "POST" })
  .inputValidator((d: LandingInput) => d)
  .handler(({ data }) =>
    guarded(["site.write"], landingInput, data, async (a, d) => ({
      id: (await saveLanding(a, d)).id,
    })),
  );
export const adminDeleteLanding = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => d)
  .handler(({ data }) =>
    guarded(["site.write"], idInput, data, async (a, d) => {
      await deleteLanding(a, d.id);
      return { ok: true };
    }),
  );

// ───────── draft preview & version history ─────────
export const adminPreviewProject = createServerFn({ method: "GET" })
  .inputValidator((d: { id: string }) => d)
  .handler(({ data }) => guarded(["content.read"], idInput, data, (_a, d) => previewProject(d.id)));
export const adminPreviewLanding = createServerFn({ method: "GET" })
  .inputValidator((d: { id: string }) => d)
  .handler(({ data }) => guarded(["content.read"], idInput, data, (_a, d) => previewLanding(d.id)));
const revisionQuery = z.object({
  type: z.enum(["site_content", "project", "article", "material", "landing_page"]),
  id: z.string().max(80),
});
export const adminRevisions = createServerFn({ method: "GET" })
  .inputValidator((d: z.input<typeof revisionQuery>) => d)
  .handler(({ data }) =>
    guarded(["content.read"], revisionQuery, data, (_a, d) => listRevisions(d.type, d.id)),
  );
/** The stored snapshot. Restoring loads it into the editor, so saving re-validates it as usual. */
export const adminRevision = createServerFn({ method: "GET" })
  .inputValidator((d: { id: string }) => d)
  .handler(({ data }) =>
    guarded(["content.read"], idInput, data, async (_a, d) => ({
      snapshot: (await getRevision(d.id)).snapshot as Record<string, Json>,
    })),
  );

// ───────── media ─────────
const mediaQuery = pageQuery.extend({ folder: z.string().max(40).optional() });
export const adminMedia = createServerFn({ method: "GET" })
  .inputValidator((d: z.input<typeof mediaQuery>) => d)
  .handler(({ data }) => guarded(["media.read"], mediaQuery, data, (_a, q) => listMedia(q)));
export const adminMediaFolders = createServerFn({ method: "GET" }).handler(() =>
  guarded(["media.read"], z.unknown(), undefined, () => mediaFolders()),
);
const mediaPatch = z.object({
  id: z.string().uuid(),
  alt: z.string().max(300),
  caption: z.string().max(500),
  folder: z.string().max(40),
});
export const adminUpdateMedia = createServerFn({ method: "POST" })
  .inputValidator((d: z.input<typeof mediaPatch>) => d)
  .handler(({ data }) =>
    guarded(["media.write"], mediaPatch, data, (a, d) => updateMedia(a, d.id, d)),
  );
export const adminMediaUsage = createServerFn({ method: "GET" })
  .inputValidator((d: { id: string }) => d)
  .handler(({ data }) => guarded(["media.read"], idInput, data, (_a, d) => mediaUsage(d.id)));
export const adminDeleteMedia = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => d)
  .handler(({ data }) =>
    guarded(["media.delete"], idInput, data, async (a, d) => {
      await deleteMedia(a, d.id);
      return { ok: true };
    }),
  );

const idsInput = z.object({ ids: z.array(z.string().uuid()).max(60) });
export const adminMediaLookup = createServerFn({ method: "GET" })
  .inputValidator((d: z.input<typeof idsInput>) => d)
  .handler(({ data }) =>
    guarded(["media.read", "content.read"], idsInput, data, (_a, d) => mediaByIds(d.ids)),
  );
