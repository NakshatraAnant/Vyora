import { createFileRoute, Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { getProjectsData } from "@/functions/public";
import { imageSrc } from "@/lib/media";
import { seoHead } from "@/lib/seo";
import { Img } from "@/components/site/Img";
import { PageHero } from "@/components/site/PageHero";
import { ConceptTag } from "@/components/site/Primitives";
import { CtaBand } from "@/components/site/CtaBand";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/projects/")({
  validateSearch: (search: Record<string, unknown>): { category?: string } => {
    const c = search["category"];
    return typeof c === "string" && c !== "All" && c.length <= 80 ? { category: c } : {};
  },
  loaderDeps: ({ search }) => ({ category: search.category }),
  loader: ({ deps }) => getProjectsData({ data: deps.category ? { category: deps.category } : {} }),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.page.seoTitle ?? "Projects",
      description: loaderData?.page.seoDescription ?? "",
      path: "/projects",
      matches,
      image: loaderData?.page.heroImage,
    }),
  errorComponent: PageError,
  component: Projects,
});

const aspects = [
  "aspect-[4/5]",
  "aspect-[16/11]",
  "aspect-[3/4]",
  "aspect-square",
  "aspect-[4/5]",
  "aspect-[16/10]",
];

function Projects() {
  const { category } = Route.useSearch();
  const { page: c, categories, projects: list } = Route.useLoaderData();
  const active = category ?? "All";
  return (
    <>
      <PageHero
        eyebrow={c.heroEyebrow}
        title={
          <>
            {c.heroTitle1}
            <br />
            <em>{c.heroTitle2}</em>
          </>
        }
        intro={c.heroIntro}
        image={imageSrc(c.heroImage, "lobby")}
        alt={c.heroAlt}
      />
      <section className="container-lux py-20 md:py-28">
        <nav
          aria-label="Filter projects"
          className="flex flex-wrap gap-2 border-b border-border pb-6"
        >
          {["All", ...categories].map((cat) => (
            <Link
              key={cat}
              to="/projects"
              search={cat === "All" ? {} : { category: cat }}
              aria-current={active === cat ? "true" : undefined}
              className={`px-4 py-2 text-sm transition-colors ${active === cat ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              {cat}
            </Link>
          ))}
        </nav>
        <motion.div layout className="mt-14 columns-1 gap-8 sm:columns-2 lg:columns-3">
          <AnimatePresence mode="popLayout">
            {list.map((p, i) => (
              <motion.div
                key={p.slug}
                layout
                initial={false}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                className="mb-12 break-inside-avoid"
              >
                <Link to="/projects/$slug" params={{ slug: p.slug }} className="group block">
                  <div className={`overflow-hidden bg-muted ${aspects[i % aspects.length]}`}>
                    <Img
                      src={imageSrc(p.image.ref)}
                      alt={p.image.alt || p.title}
                      sizes="(min-width: 64rem) 30vw, (min-width: 40rem) 46vw, 100vw"
                      className="h-full w-full object-cover transition-transform duration-[1600ms] group-hover:scale-105"
                    />
                  </div>
                  <div className="mt-5">
                    <div className="flex items-center justify-between gap-3">
                      <p className="eyebrow text-muted-foreground">
                        {p.category} · {p.location}
                      </p>
                      {p.nature === "concept" && <ConceptTag className="text-muted-foreground" />}
                    </div>
                    <h2 className="mt-3 text-3xl transition-colors group-hover:text-bronze">
                      {p.title}
                    </h2>
                    <p className="mt-2 text-sm text-muted-foreground">{p.summary}</p>
                  </div>
                </Link>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
        {list.length === 0 && (
          <p className="py-20 text-center text-muted-foreground">Nothing in this category yet.</p>
        )}
      </section>
      <CtaBand />
    </>
  );
}
