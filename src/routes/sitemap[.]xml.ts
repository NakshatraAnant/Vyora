import { createFileRoute } from "@tanstack/react-router";
import { env } from "@/server/env.server";
import { log } from "@/server/lib/logger.server";
import { getBlocks } from "@/server/modules/content.service.server";
import { publicLandings } from "@/server/modules/landing.service.server";
import { publicMaterials } from "@/server/modules/materials.service.server";
import { publicArticles } from "@/server/modules/insights.service.server";
import { publicProjects } from "@/server/modules/portfolio.service.server";

const STATIC = [
  "/",
  "/about",
  "/what-we-do",
  "/homes",
  "/atelier",
  "/workplace",
  "/projects",
  "/materials",
  "/insights",
  "/philosophy",
  "/process",
  "/faqs",
  "/inspiration",
  "/brief",
  "/estimate",
  "/consultation",
  "/partners",
  "/locations",
  "/contact",
];
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** XML sitemap of public pages plus every published project and article. */
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const base = env().SITE_URL;
        let dynamic: { loc: string; lastmod?: string | null }[] = [];
        try {
          const [projects, articles, materials, places, legal] = await Promise.all([
            publicProjects(),
            publicArticles(),
            publicMaterials(),
            publicLandings(),
            getBlocks([
              "page.privacy",
              "page.terms",
              "page.service-scope",
              "page.cancellation",
              "page.disclosures",
            ]),
          ]);
          dynamic = [
            ...materials.map((m) => ({ loc: `/materials/${m.slug}` })),
            ...places.map((l) => ({ loc: `/locations/${l.slug}` })),
            // Legal drafts are noindex until approved, so they are not listed either.
            ...Object.entries(legal)
              .filter(([, b]) => b.approved)
              .map(([k]) => ({ loc: k.replace("page.", "/") })),
            ...projects.map((p) => ({ loc: `/projects/${p.slug}` })),
            ...articles.map((a) => ({ loc: `/insights/${a.slug}`, lastmod: a.publishedAt })),
          ];
        } catch (error) {
          log.error("sitemap.partial", { error });
        }
        const urls = [...STATIC.map((loc) => ({ loc, lastmod: null as string | null })), ...dynamic]
          .map(
            (u) =>
              `  <url><loc>${esc(base + u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod.slice(0, 10)}</lastmod>` : ""}</url>`,
          )
          .join("\n");
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
          {
            headers: {
              "content-type": "application/xml; charset=utf-8",
              "cache-control": "public, max-age=3600",
            },
          },
        );
      },
    },
  },
});
