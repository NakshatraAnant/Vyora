import { createFileRoute, Link } from "@tanstack/react-router";
import { getMaterialsData } from "@/functions/public";
import { imageSrc } from "@/lib/media";
import { seoHead } from "@/lib/seo";
import { PageHero } from "@/components/site/PageHero";
import { Reveal, RevealImage } from "@/components/site/Reveal";
import { SectionHeading } from "@/components/site/Primitives";
import { CtaBand } from "@/components/site/CtaBand";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/materials/")({
  validateSearch: (s: Record<string, unknown>): { category?: string } => {
    const c = s["category"];
    return typeof c === "string" && c !== "All" && c.length <= 80 ? { category: c } : {};
  },
  loader: () => getMaterialsData(),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.page.seoTitle ?? "Materials & Craft",
      description: loaderData?.page.seoDescription ?? "",
      path: "/materials",
      matches,
      image: loaderData?.page.heroImage,
    }),
  errorComponent: PageError,
  component: Materials,
});

function Materials() {
  const { page: c, materials } = Route.useLoaderData();
  const active = Route.useSearch().category ?? "All";
  const categories = [...new Set(materials.map((m) => m.category).filter(Boolean))];
  const list = active === "All" ? materials : materials.filter((m) => m.category === active);
  return (
    <>
      <PageHero
        title={
          <>
            {c.heroTitle1}
            <br />
            <em>{c.heroTitle2}</em>
          </>
        }
        intro={c.heroIntro}
        image={imageSrc(c.heroImage, "marble")}
        alt={c.heroAlt}
      />
      <section className="container-lux py-16 md:py-24">
        <nav
          aria-label="Filter materials"
          className="flex flex-wrap gap-2 border-b border-border pb-6"
        >
          {["All", ...categories].map((x) => (
            <Link
              key={x}
              to="/materials"
              search={x === "All" ? {} : { category: x }}
              resetScroll={false}
              aria-current={active === x ? "true" : undefined}
              className={`px-4 py-2 text-sm transition-colors ${active === x ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              {x}
            </Link>
          ))}
        </nav>
        <ul className="mt-12 grid grid-cols-2 gap-x-4 gap-y-12 md:gap-x-8 lg:grid-cols-4">
          {list.map((m) => (
            <li key={m.slug}>
              <Link to="/materials/$slug" params={{ slug: m.slug }} className="group block">
                <RevealImage
                  src={imageSrc(m.image.ref)}
                  alt={m.image.alt || m.name}
                  sizes="(min-width: 64rem) 22vw, 48vw"
                  className="aspect-[4/5]"
                />
                <h2 className="mt-4 text-2xl group-hover:text-bronze md:text-3xl">{m.name}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{m.origin}</p>
              </Link>
            </li>
          ))}
        </ul>
        {list.length === 0 && (
          <p className="py-20 text-center text-muted-foreground">Nothing in this category yet.</p>
        )}
      </section>
      <section className="bg-muted py-24 md:py-32">
        <div className="container-lux">
          <SectionHeading title={c.craftTitle} />
          <div className="mt-14 grid gap-8 md:grid-cols-3">
            {c.craft.map((card, i) => (
              <Reveal
                key={`${i}-${card.title}`}
                delay={i * 0.06}
                className={i === 1 ? "md:mt-20" : ""}
              >
                <RevealImage
                  src={imageSrc(card.image)}
                  alt=""
                  sizes="(min-width: 48rem) 30vw, 100vw"
                  className="aspect-[3/4]"
                />
                <h3 className="mt-5 text-3xl">{card.title}</h3>
                <p className="mt-2 text-muted-foreground">{card.body}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      <CtaBand image={imageSrc("materials")} title={c.ctaTitle} text={c.ctaText} />
    </>
  );
}
