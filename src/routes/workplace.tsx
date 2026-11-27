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
        <div className="mt-16 grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-4">
          {c.pillars.map((p, i) => (
            <Reveal key={p.title} delay={i * 0.05} className="bg-background p-8">
              <p className="eyebrow text-bronze">0{i + 1}</p>
              <h3 className="mt-6 text-2xl">{p.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{p.body}</p>
            </Reveal>
          ))}
        </div>
      </section>
      <section className="bg-muted py-28 md:py-40">
        <div className="container-lux">
          <SectionHeading
            eyebrow="Settings"
            title="Every space a workplace needs."
            intro="Concept visualisations."
          />
          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {c.settings.map((s, i) => (
              <Reveal key={`${i}-${s.title}`} delay={(i % 3) * 0.06}>
                <RevealImage src={imageSrc(s.image)} alt={s.title} className="aspect-[4/3]" />
                <p className="mt-4 font-serif text-2xl">{s.title}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      <section className="container-lux grid items-center gap-14 py-28 md:grid-cols-2 md:py-40">
        <Reveal>
          <p className="eyebrow text-bronze">Growth proposition</p>
          <h2 className="mt-6 text-4xl md:text-6xl">{c.growthTitle}</h2>
          <p className="mt-6 max-w-md leading-relaxed text-muted-foreground">{c.growthBody}</p>
        </Reveal>
        <RevealImage src={img.facade} alt="Office building facade" className="aspect-[4/5]" />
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
