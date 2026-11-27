import { createFileRoute, Link } from "@tanstack/react-router";
import { img } from "@/assets/images";
import { getServicesData } from "@/functions/public";
import { imageSrc } from "@/lib/media";
import { seoHead } from "@/lib/seo";
import type { PublicService } from "@/server/modules/catalog.service.server";
import { PageHero } from "@/components/site/PageHero";
import { Reveal, RevealImage } from "@/components/site/Reveal";
import { CtaLink, SectionHeading } from "@/components/site/Primitives";
import { CtaBand } from "@/components/site/CtaBand";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/what-we-do")({
  loader: () => getServicesData(),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.page.seoTitle ?? "What We Do",
      description: loaderData?.page.seoDescription ?? "",
      path: "/what-we-do",
      matches,
      image: loaderData?.page.heroImage,
    }),
  errorComponent: PageError,
  component: WhatWeDo,
});

function WhatWeDo() {
  const { page: c, services } = Route.useLoaderData();
  const launch = services.filter((s) => s.availability === "launch");
  const future = services.filter((s) => s.availability === "planned");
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
        image={imageSrc(c.heroImage, "kitchen")}
        alt={c.heroAlt}
      />
      <nav
        aria-label="Services"
        className="sticky top-20 z-30 border-b border-border bg-background/90 backdrop-blur-md"
      >
        <div className="container-lux flex gap-6 overflow-x-auto py-4 text-xs uppercase tracking-[0.18em] [scrollbar-width:none]">
          {services.map((s) => (
            <a
              key={s.slug}
              href={`#${s.slug}`}
              className="shrink-0 text-muted-foreground hover:text-foreground"
            >
              {s.title}
            </a>
          ))}
        </div>
      </nav>
      <section className="container-lux py-24 md:py-32">
        <SectionHeading eyebrow="Launch Services" title={c.launchTitle} />
        <div className="mt-20 space-y-28">
          {launch.map((s, i) => (
            <ServiceBlock key={s.slug} s={s} flip={i % 2 === 1} />
          ))}
        </div>
        {launch.length === 0 && (
          <p className="mt-16 text-muted-foreground">
            Service details are being updated. Please get in touch to discuss your project.
          </p>
        )}
      </section>
      {future.length > 0 && (
        <section className="bg-muted py-24 md:py-32">
          <div className="container-lux">
            <SectionHeading
              eyebrow="Future Capabilities"
              title="In development."
              intro={c.futureIntro}
            />
            <div className="mt-16 grid gap-10 md:grid-cols-2 lg:grid-cols-3">
              {future.map((s) => (
                <Reveal key={s.slug} id={s.slug} className="scroll-mt-40">
                  <RevealImage
                    src={imageSrc(s.image.ref)}
                    alt={s.image.alt || s.title}
                    className="aspect-[4/3]"
                    imgClassName="grayscale-[35%]"
                  />
                  <p className="eyebrow mt-5 text-bronze">Planned</p>
                  <h3 className="mt-2 text-3xl">{s.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {s.description}
                  </p>
                  <p className="mt-4 text-xs text-muted-foreground">
                    <span className="text-foreground">Scope: </span>
                    {s.scope.join(" · ")}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    <span className="text-foreground">Related: </span>
                    {s.related.join(" · ")}
                  </p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}
      <CtaBand title={c.ctaTitle} text={c.ctaText} image={img.lobby} />
    </>
  );
}

function ServiceBlock({ s, flip }: { s: PublicService; flip: boolean }) {
  return (
    <article id={s.slug} className="grid scroll-mt-40 items-start gap-10 md:grid-cols-12">
      <div className={`md:col-span-6 ${flip ? "md:order-2 md:col-start-7" : ""}`}>
        <RevealImage
          src={imageSrc(s.image.ref)}
          alt={s.image.alt || s.title}
          className="aspect-[5/4]"
        />
      </div>
      <Reveal className={`md:col-span-5 ${flip ? "md:order-1" : "md:col-start-8"}`}>
        <h3 className="text-4xl md:text-5xl">{s.title}</h3>
        <p className="mt-5 leading-relaxed text-muted-foreground">{s.description}</p>
        <div className="mt-8 grid grid-cols-2 gap-8 border-t border-border pt-8 text-sm">
          <List title="Scope of work" items={s.scope} />
          <List title="Key deliverables" items={s.deliverables} />
        </div>
        {s.related.length > 0 && (
          <p className="mt-6 text-xs text-muted-foreground">
            <span className="eyebrow text-foreground">Related · </span>
            {s.related.join(" · ")}
          </p>
        )}
        {s.relatedProjects.length > 0 && (
          <p className="mt-3 text-xs text-muted-foreground">
            <span className="eyebrow text-foreground">Projects · </span>
            {s.relatedProjects.map((p, i) => (
              <span key={p.slug}>
                {i > 0 && " · "}
                <Link
                  to="/projects/$slug"
                  params={{ slug: p.slug }}
                  className="link-underline pb-0.5 hover:text-foreground"
                >
                  {p.title}
                </Link>
              </span>
            ))}
          </p>
        )}
        <CtaLink to="/contact" className="mt-8">
          Enquire
        </CtaLink>
      </Reveal>
    </article>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <p className="eyebrow text-bronze">{title}</p>
      <ul className="mt-4 space-y-2">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  );
}
