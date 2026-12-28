import { createFileRoute } from "@tanstack/react-router";
import { img } from "@/assets/images";
import { getWorkplacePage } from "@/functions/public";
import { imageSrc } from "@/lib/media";
import { breadcrumbJsonLd, seoHead, siteUrlFrom } from "@/lib/seo";
import { PageHero } from "@/components/site/PageHero";
import { Reveal, RevealImage } from "@/components/site/Reveal";
import { CtaLink, SectionHeading } from "@/components/site/Primitives";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/workplace")({
  loader: () => getWorkplacePage(),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.seoTitle ?? "VYORA Workplace",
      description: loaderData?.seoDescription ?? "",
      path: "/workplace",
      matches,
      image: loaderData?.heroImage,
      jsonLd: breadcrumbJsonLd(siteUrlFrom(matches), [
        { name: "Home", path: "/" },
        { name: "VYORA Workplace", path: "/workplace" },
      ]),
    }),
  errorComponent: PageError,
  component: Workplace,
});

function Workplace() {
  const c = Route.useLoaderData();
  // Several settings may share a picture; show each picture once.
  const views = [...new Set(c.settings.map((s) => s.image))].slice(0, 4);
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
        image={imageSrc(c.heroImage, "workplace")}
        alt={c.heroAlt}
      >
        <div className="mt-10">
          <CtaLink to="/contact" variant="light">
            Corporate enquiry
          </CtaLink>
        </div>
      </PageHero>
      <section className="container-lux py-28 md:py-40">
        <SectionHeading eyebrow="The Proposition" title={c.propositionTitle} />
        <dl className="mt-14 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {c.pillars.map((p) => (
            <div key={p.title} className="border-t border-foreground/30 pt-5">
              <dt className="font-serif text-2xl leading-snug">{p.title}</dt>
              <dd className="mt-3 leading-relaxed text-muted-foreground">{p.body}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="bg-muted py-28 md:py-40">
        <div className="container-lux grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SectionHeading title="Every space a workplace needs." />
            <ul className="mt-10 border-t border-foreground/30">
              {c.settings.map((s, i) => (
                <li
                  key={`${i}-${s.title}`}
                  className="border-b border-border py-4 font-serif text-2xl"
                >
                  {s.title}
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-6 lg:col-span-7">
            {views.map((v, i) => (
              <RevealImage
                key={v}
                src={imageSrc(v)}
                alt={`Workplace concept visualisation ${i + 1}`}
                className={i % 2 ? "ml-auto aspect-[4/3] w-4/5" : "aspect-[3/2]"}
              />
            ))}
            <p className="text-sm text-muted-foreground">Concept visualisations.</p>
          </div>
        </div>
      </section>
      <section className="container-lux grid items-center gap-14 py-28 md:grid-cols-2 md:py-40">
        <Reveal>
          <p className="eyebrow text-bronze">Growth proposition</p>
          <h2 className="mt-6 text-4xl md:text-6xl">{c.growthTitle}</h2>
          <p className="mt-6 max-w-md leading-relaxed text-muted-foreground">{c.growthBody}</p>
        </Reveal>
        <RevealImage
          src={img.facade}
          alt="Office building facade, concept visualisation"
          className="aspect-[4/5]"
        />
      </section>
      <section className="bg-ink py-28 text-ivory md:py-36">
        <Reveal className="container-lux flex flex-col items-start justify-between gap-10 md:flex-row md:items-end">
          <div>
            <h2 className="max-w-2xl text-5xl leading-tight md:text-6xl">{c.ctaTitle}</h2>
            <p className="mt-5 max-w-md text-ivory/70">{c.ctaBody}</p>
          </div>
          <CtaLink to="/contact" variant="light">
            Start a corporate enquiry
          </CtaLink>
        </Reveal>
      </section>
    </>
  );
}
