import { createFileRoute } from "@tanstack/react-router";
import { img } from "@/assets/images";
import { getAboutData } from "@/functions/public";
import { imageSrc } from "@/lib/media";
import { seoHead } from "@/lib/seo";
import { PageHero } from "@/components/site/PageHero";
import { Reveal, RevealImage } from "@/components/site/Reveal";
import { Eyebrow, SectionHeading } from "@/components/site/Primitives";
import { CtaBand } from "@/components/site/CtaBand";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/about")({
  loader: () => getAboutData(),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.["page.about"].seoTitle ?? "About",
      description: loaderData?.["page.about"].seoDescription ?? "",
      path: "/about",
      matches,
      image: loaderData?.["page.about"].heroImage,
    }),
  errorComponent: PageError,
  component: About,
});

function About() {
  const d = Route.useLoaderData();
  const c = d["page.about"];
  const philosophy = d["section.philosophy"].items;
  const process = d["section.process"].items;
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
        image={imageSrc(c.heroImage, "courtyard")}
        alt={c.heroAlt}
      />

      <section className="container-lux grid gap-14 py-28 md:py-40 lg:grid-cols-12">
        <Reveal className="lg:col-span-5">
          <Eyebrow>Introduction</Eyebrow>
        </Reveal>
        <Reveal className="lg:col-span-7">
          <p className="font-serif text-3xl leading-snug md:text-5xl">{c.statement}</p>
          <p className="mt-10 max-w-xl text-lg leading-relaxed text-muted-foreground">
            {c.statementBody}
          </p>
        </Reveal>
      </section>

      <section className="grid md:grid-cols-2">
        {[
          { k: "Vision", t: c.vision, i: img.facade },
          { k: "Mission", t: c.mission, i: img.materials },
        ].map((b) => (
          <div key={b.k} className="relative min-h-[70svh] overflow-hidden bg-ink text-ivory">
            <img
              src={b.i}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover opacity-50"
            />
            <Reveal className="relative flex h-full min-h-[70svh] flex-col justify-end p-8 md:p-16">
              <p className="eyebrow text-stone">{b.k}</p>
              <p className="mt-6 max-w-lg font-serif text-3xl leading-snug md:text-4xl">{b.t}</p>
            </Reveal>
          </div>
        ))}
      </section>

      <section className="container-lux py-28 md:py-40">
        <SectionHeading eyebrow="Philosophy" title="Six commitments that shape every project." />
        <div className="mt-16 grid gap-px bg-border md:grid-cols-3">
          {philosophy.map((p) => (
            <Reveal key={p.title} className="bg-background p-8 md:p-10">
              <h3 className="text-3xl">{p.title}</h3>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{p.body}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="bg-muted py-28 md:py-40">
        <div className="container-lux grid gap-16 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SectionHeading eyebrow="Design Principles" title="What we hold to." />
            <RevealImage
              src={img.furniture}
              alt="Sculptural lounge chair"
              className="mt-12 aspect-[4/5] max-w-sm"
            />
          </div>
          <div className="lg:col-span-6 lg:col-start-7">
            {c.principles.map((p, i) => (
              <Reveal key={p.title} className="border-t border-border py-10">
                <p className="eyebrow text-bronze">Principle 0{i + 1}</p>
                <h3 className="mt-3 text-3xl md:text-4xl">{p.title}</h3>
                <p className="mt-3 text-muted-foreground">{p.body}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="container-lux py-28 md:py-40">
        <SectionHeading
          eyebrow="Integrated Business Model"
          title="Design, engineering and delivery — joined."
          intro={c.modelIntro}
        />
        <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {c.modelSteps.map((s, i) => (
            <Reveal key={s} delay={i * 0.06} className="border border-border p-8">
              <p className="font-serif text-5xl text-bronze">0{i + 1}</p>
              <p className="mt-8 text-2xl font-serif">{s}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="bg-ink py-28 text-ivory md:py-40">
        <div className="container-lux grid gap-16 lg:grid-cols-2">
          <div>
            <SectionHeading
              eyebrow="Our Approach"
              title="A clear path from first conversation to handover."
            />
            <ol className="mt-12 space-y-4">
              {process.map((p) => (
                <Reveal key={p.n}>
                  <li className="flex gap-6 border-b border-ivory/10 pb-4">
                    <span className="eyebrow pt-1 text-bronze">{p.n}</span>
                    <span className="font-serif text-2xl">{p.title}</span>
                  </li>
                </Reveal>
              ))}
            </ol>
          </div>
          <div>
            <SectionHeading
              eyebrow="Quality & Execution Standards"
              title="Standards, written down."
            />
            <ul className="mt-12 space-y-5">
              {c.standards.map((s) => (
                <Reveal key={s}>
                  <li className="flex gap-4 text-lg text-ivory/80">
                    <span className="mt-3 h-px w-6 shrink-0 bg-bronze" />
                    {s}
                  </li>
                </Reveal>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="container-lux py-28 text-center md:py-40">
        <Reveal className="mx-auto max-w-3xl">
          <Eyebrow className="justify-center">Long-term Vision</Eyebrow>
          <p className="mt-8 font-serif text-3xl leading-snug md:text-5xl">{c.longTermVision}</p>
        </Reveal>
      </section>
      <CtaBand image={img.living} />
    </>
  );
}
