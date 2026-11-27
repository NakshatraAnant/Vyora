/**
 * Public API (server functions) for the website. Each page loader makes one call.
 * Only published, non-deleted content is ever returned here.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { BLOCKS, type BlockKey } from "@/content/blocks";
import type { EnquiryResult } from "@/lib/enquiry";
import { clientIpHash } from "@/server/auth/context.server";
import { env } from "@/server/env.server";
import { log } from "@/server/lib/logger.server";
import { run } from "@/server/lib/run.server";
import { publicServices, publicVerticals } from "@/server/modules/catalog.service.server";
import { getBlocks } from "@/server/modules/content.service.server";
import {
  publicArticle,
  publicArticleCategories,
  publicArticles,
} from "@/server/modules/insights.service.server";
import { submitEnquiry as intake } from "@/server/modules/leads.service.server";
import { publicMaterials } from "@/server/modules/materials.service.server";
import {
  publicProject,
  publicProjectCategories,
  publicProjects,
} from "@/server/modules/portfolio.service.server";

const SHELL_KEYS = [
  "site.general",
  "site.navigation",
  "site.contact",
  "site.seo",
  "section.cta",
] as const satisfies BlockKey[];
const shellDefaults = () =>
  Object.fromEntries(SHELL_KEYS.map((k) => [k, BLOCKS[k].defaults])) as {
    [K in (typeof SHELL_KEYS)[number]]: (typeof BLOCKS)[K]["defaults"];
  };

/** Header, footer, contact details and SEO defaults. Falls back to built-in copy if the DB is unreachable. */
export const getSiteShell = createServerFn({ method: "GET" }).handler(async () => {
  let siteUrl = "http://localhost:3000";
  try {
    siteUrl = env().SITE_URL;
    return { ...(await getBlocks([...SHELL_KEYS])), siteUrl, degraded: false };
  } catch (error) {
    log.error("site_shell.fallback", { error });
    return { ...shellDefaults(), siteUrl, degraded: true };
  }
});

export const getHomeData = createServerFn({ method: "GET" }).handler(() =>
  run(async () => {
    const [blocks, verticals, featured, articles] = await Promise.all([
      getBlocks(["page.home", "section.philosophy", "section.process", "section.horizon"]),
      publicVerticals(),
      publicProjects({ featuredOnly: true, limit: 4 }),
      publicArticles({ limit: 3 }),
    ]);
    const materials = (await publicMaterials()).slice(0, 9);
    return {
      ...blocks,
      verticals: verticals.filter((v) => v.availability === "launch"),
      featured,
      articles,
      materials,
    };
  }),
);

export const getAboutData = createServerFn({ method: "GET" }).handler(() =>
  run(() => getBlocks(["page.about", "section.philosophy", "section.process"])),
);

export const getHomesPage = createServerFn({ method: "GET" }).handler(() =>
  run(async () => (await getBlocks(["page.homes"]))["page.homes"]),
);
export const getAtelierPage = createServerFn({ method: "GET" }).handler(() =>
  run(async () => (await getBlocks(["page.atelier"]))["page.atelier"]),
);
export const getWorkplacePage = createServerFn({ method: "GET" }).handler(() =>
  run(async () => (await getBlocks(["page.workplace"]))["page.workplace"]),
);

export const getServicesData = createServerFn({ method: "GET" }).handler(() =>
  run(async () => ({
    page: (await getBlocks(["page.what-we-do"]))["page.what-we-do"],
    services: await publicServices(),
  })),
);

export const getProjectsData = createServerFn({ method: "GET" })
  .inputValidator(z.object({ category: z.string().max(80).optional() }))
  .handler(({ data }) =>
    run(async () => ({
      page: (await getBlocks(["page.projects"]))["page.projects"],
      categories: await publicProjectCategories(),
      projects: await publicProjects({ category: data.category }),
    })),
  );

export const getProjectDetail = createServerFn({ method: "GET" })
  .inputValidator(z.object({ slug: z.string().max(120) }))
  .handler(({ data }) => run(() => publicProject(data.slug)));

export const getMaterialsData = createServerFn({ method: "GET" }).handler(() =>
  run(async () => ({
    page: (await getBlocks(["page.materials"]))["page.materials"],
    materials: await publicMaterials(),
  })),
);

export const getInsightsData = createServerFn({ method: "GET" })
  .inputValidator(z.object({ category: z.string().max(80).optional() }))
  .handler(({ data }) =>
    run(async () => {
      const [page, categories, all, filtered] = await Promise.all([
        getBlocks(["page.insights"]),
        publicArticleCategories(),
        publicArticles(),
        data.category ? publicArticles({ category: data.category }) : Promise.resolve(null),
      ]);
      return { page: page["page.insights"], categories, all, filtered };
    }),
  );

export const getArticleDetail = createServerFn({ method: "GET" })
  .inputValidator(z.object({ slug: z.string().max(120) }))
  .handler(({ data }) => run(() => publicArticle(data.slug)));

export const getContactData = createServerFn({ method: "GET" }).handler(() =>
  run(() => getBlocks(["page.contact", "site.enquiry", "site.contact"])),
);

export const getLegalPage = createServerFn({ method: "GET" })
  .inputValidator(z.object({ page: z.enum(["page.privacy", "page.terms"]) }))
  .handler(({ data }) => run(async () => (await getBlocks([data.page]))[data.page]));

/** Public enquiry intake. Input is validated inside the service so visitors get field-level messages. */
export const submitEnquiry = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => d)
  .handler(async ({ data }): Promise<EnquiryResult> => {
    try {
      return await intake(data, { ipHash: await clientIpHash() });
    } catch (error) {
      log.error("enquiry.failed", { error });
      return {
        ok: false,
        message: "We couldn't send your enquiry just now. Please try again in a moment.",
      };
    }
  });
