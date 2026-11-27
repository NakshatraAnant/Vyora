import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { getInsightsData } from "@/functions/public";
import { imageSrc } from "@/lib/media";
import { seoHead } from "@/lib/seo";
import { Reveal } from "@/components/site/Reveal";
import { Eyebrow } from "@/components/site/Primitives";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/insights/")({
  validateSearch: (search: Record<string, unknown>): { category?: string } => {
    const c = search["category"];
    return typeof c === "string" && c !== "All" && c.length <= 80 ? { category: c } : {};
  },
  loaderDeps: ({ search }) => ({ category: search.category }),
  loader: ({ deps }) => getInsightsData({ data: deps.category ? { category: deps.category } : {} }),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.page.seoTitle ?? "Insights",
      description: loaderData?.page.seoDescription ?? "",
      path: "/insights",
      matches,
      image: loaderData?.all[0]?.image.ref,
    }),
  errorComponent: PageError,
  component: Insights,
});

function Insights() {
  const { category } = Route.useSearch();
  const { categories, all, filtered } = Route.useLoaderData();
  const active = category ?? "All";
  const [featured, ...rest] = all;
  const list = active === "All" ? rest : (filtered ?? []);
  const anySample = all.some((a) => a.isSample);
  return (
    <>
      {featured && active === "All" && (
        <section className="relative min-h-[88svh] overflow-hidden bg-ink text-ivory">
          <img
            src={imageSrc(featured.image.ref)}
            alt=""
            fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover opacity-60"
          />
          <div className="scrim absolute inset-0" aria-hidden />
          <div className="container-lux relative flex min-h-[88svh] flex-col justify-end pb-16 pt-40 md:pb-24">
            <p className="eyebrow text-stone">
              Journal · Featured{featured.isSample ? " · Sample article" : ""}
            </p>
            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1.1 }}
              className="mt-6 max-w-4xl text-5xl leading-[1] md:text-7xl"
            >
              {featured.title}
            </motion.h1>
            <p className="mt-6 max-w-lg text-ivory/75">{featured.excerpt}</p>
            <Link
              to="/insights/$slug"
              params={{ slug: featured.slug }}
              className="mt-8 inline-block w-fit bg-ivory px-7 py-4 text-xs uppercase tracking-[0.2em] text-ink hover:bg-bronze hover:text-ivory"
            >
              Read article
            </Link>
          </div>
        </section>
      )}
      <section
        className={`container-lux pb-28 ${active === "All" && featured ? "pt-20" : "pt-36"}`}
      >
        {active !== "All" && <h1 className="mb-10 text-5xl md:text-7xl">{active}</h1>}
        {active === "All" && !featured && <h1 className="mb-10 text-5xl md:text-7xl">Insights</h1>}
        <div
          role="tablist"
          aria-label="Filter articles"
          className="flex gap-2 overflow-x-auto border-b border-border pb-6"
        >
          {["All", ...categories].map((c) => (
            <Link
              key={c}
              to="/insights"
              search={c === "All" ? {} : { category: c }}
              role="tab"
              aria-selected={active === c}
              className={`shrink-0 px-4 py-2 text-xs uppercase tracking-[0.18em] ${active === c ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              {c}
            </Link>
          ))}
        </div>
        <div className="mt-14 grid gap-x-10 gap-y-16 md:grid-cols-2 lg:grid-cols-3">
          {list.map((a, i) => (
            <Reveal key={a.slug} delay={(i % 3) * 0.06}>
              <Link to="/insights/$slug" params={{ slug: a.slug }} className="group block">
                <div className="aspect-[4/3] overflow-hidden bg-muted">
                  <img
                    src={imageSrc(a.image.ref)}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-[1600ms] group-hover:scale-105"
                  />
                </div>
                <p className="eyebrow mt-6 text-bronze">
                  {a.category} · {a.minutes} min read
                </p>
                <h2 className="mt-3 text-3xl leading-snug group-hover:text-bronze">{a.title}</h2>
                <p className="mt-3 text-sm text-muted-foreground">{a.excerpt}</p>
              </Link>
            </Reveal>
          ))}
        </div>
        {list.length === 0 && (
          <div className="py-24 text-center">
            <Eyebrow className="justify-center">Coming soon</Eyebrow>
            <p className="mt-4 text-muted-foreground">No articles in this category yet.</p>
          </div>
        )}
        {anySample && (
          <p className="mt-20 text-xs text-muted-foreground">
            Articles marked as samples are demonstration editorial content.
          </p>
        )}
      </section>
    </>
  );
}
