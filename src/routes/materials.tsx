import { createFileRoute, Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { getMaterialsData } from "@/functions/public";
import { imageSrc } from "@/lib/media";
import { seoHead } from "@/lib/seo";
import { PageHero } from "@/components/site/PageHero";
import { Reveal } from "@/components/site/Reveal";
import { SectionHeading } from "@/components/site/Primitives";
import { CtaBand } from "@/components/site/CtaBand";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/materials")({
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

const AVAILABILITY = {
  in_library: "",
  on_request: "Available on request",
  discontinued: "No longer specified",
} as const;

function Materials() {
  const { page: c, materials } = Route.useLoaderData();
  const [active, setActive] = useState(0);
  const m = materials[active];
  const details = m
    ? (
        [
          ["Applications", m.applications],
          ["Finishes", m.finishes],
          ["Colours", m.colours],
          ["Properties", m.properties],
        ] as const
      ).filter(([, v]) => v.length > 0)
    : [];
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
        image={imageSrc(c.heroImage, "marble")}
        alt={c.heroAlt}
      />
      <section className="bg-ink py-24 text-ivory md:py-32">
        <div className="container-lux grid gap-12 lg:grid-cols-12">
          <ul className="lg:col-span-4" aria-label="Materials">
            {materials.map((x, i) => (
              <li key={x.slug}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onClick={() => setActive(i)}
                  aria-pressed={i === active}
                  className={`flex w-full items-baseline justify-between border-b border-ivory/10 py-3 text-left font-serif text-2xl transition-all duration-500 md:text-3xl ${i === active ? "pl-3 text-bronze" : "text-ivory/60 hover:text-ivory"}`}
                >
                  {x.name}
                  <span className="eyebrow text-[0.6rem] text-ivory/40">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="lg:col-span-8">
            <div className="lg:sticky lg:top-28">
              <div className="relative aspect-[4/3] overflow-hidden bg-charcoal">
                <AnimatePresence mode="sync">
                  {m && (
                    <motion.img
                      key={m.slug}
                      src={imageSrc(m.image.ref)}
                      alt={m.image.alt || m.name}
                      initial={{ opacity: 0, scale: 1.08 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  )}
                </AnimatePresence>
              </div>
              {m && (
                <motion.div
                  key={m.slug}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6 }}
                  className="mt-8 grid gap-6 md:grid-cols-2"
                >
                  <div>
                    <h2 className="text-5xl">{m.name}</h2>
                    <p className="eyebrow mt-3 text-bronze">{m.origin}</p>
                    {AVAILABILITY[m.availability] && (
                      <p className="mt-3 text-xs text-ivory/50">{AVAILABILITY[m.availability]}</p>
                    )}
                  </div>
                  <div>
                    <p className="leading-relaxed text-ivory/70">{m.note}</p>
                    {(details.length > 0 || m.specifications.length > 0) && (
                      <dl className="mt-6 space-y-3 border-t border-ivory/10 pt-5 text-sm">
                        {m.specifications.map((s) => (
                          <div key={s.label} className="flex justify-between gap-6">
                            <dt className="text-ivory/50">{s.label}</dt>
                            <dd className="text-right">{s.value}</dd>
                          </div>
                        ))}
                        {details.map(([k, v]) => (
                          <div key={k} className="flex justify-between gap-6">
                            <dt className="text-ivory/50">{k}</dt>
                            <dd className="text-right">{v.join(", ")}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    {m.relatedProjects.length > 0 && (
                      <p className="mt-4 text-xs text-ivory/50">
                        Seen in{" "}
                        {m.relatedProjects.map((p, i) => (
                          <span key={p.slug}>
                            {i > 0 && ", "}
                            <Link
                              to="/projects/$slug"
                              params={{ slug: p.slug }}
                              className="link-underline pb-0.5 text-ivory/80"
                            >
                              {p.title}
                            </Link>
                          </span>
                        ))}
                      </p>
                    )}
                  </div>
                </motion.div>
              )}
              {!m && (
                <p className="mt-8 text-ivory/60">
                  The materials library is being curated. Please check back soon.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>
      <section className="container-lux py-28 md:py-40">
        <SectionHeading eyebrow="Craftsmanship" title={c.craftTitle} />
        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {c.craft.map((card, i) => (
            <Reveal key={`${i}-${card.title}`} delay={i * 0.08}>
              <div className="group aspect-[3/4] overflow-hidden">
                <img
                  src={imageSrc(card.image)}
                  alt={card.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-[1600ms] group-hover:scale-105"
                />
              </div>
              <h3 className="mt-5 text-3xl">{card.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{card.body}</p>
            </Reveal>
          ))}
        </div>
      </section>
      <CtaBand image={imageSrc("materials")} title={c.ctaTitle} text={c.ctaText} />
    </>
  );
}
