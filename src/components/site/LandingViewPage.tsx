import type { LandingView } from "@/server/modules/landing.service.server";
import { imageSrc } from "@/lib/media";
import { CtaBand } from "./CtaBand";
import { PageHero } from "./PageHero";
import { TextLink } from "./Primitives";
import { Reveal } from "./Reveal";
import { asTo } from "./shell";

export function LandingViewPage({ page: p }: { page: LandingView }) {
  return (
    <>
      <PageHero
        eyebrow={p.city}
        title={
          <>
            {p.title}
            {p.titleAccent && (
              <>
                <br />
                <em>{p.titleAccent}</em>
              </>
            )}
          </>
        }
        intro={p.intro}
        image={imageSrc(p.image.ref)}
        alt={p.image.alt}
      />
      <div className="container-lux py-20 md:py-32">
        {p.sections.map((s) => (
          <Reveal
            key={s.title}
            className="grid gap-4 border-t border-border py-10 first:border-t-0 md:grid-cols-12 md:py-14"
          >
            <h2 className="text-3xl md:col-span-5 md:text-5xl">{s.title}</h2>
            <p className="max-w-xl text-lg leading-relaxed text-muted-foreground md:col-span-6 md:col-start-7">
              {s.body}
            </p>
          </Reveal>
        ))}
      </div>
      {p.faqs.length > 0 && (
        <section className="bg-muted py-20 md:py-28">
          <div className="container-lux grid gap-10 lg:grid-cols-12">
            <h2 className="text-4xl lg:col-span-4">Asked here often</h2>
            <dl className="space-y-9 lg:col-span-7 lg:col-start-6">
              {p.faqs.map((f) => (
                <div key={f.question}>
                  <dt className="font-serif text-2xl">{f.question}</dt>
                  <dd className="mt-2 leading-relaxed text-muted-foreground">{f.answer}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      )}
      <div className="container-lux flex flex-wrap gap-x-10 gap-y-4 py-14">
        {p.vertical && <TextLink to={asTo(p.vertical.to)}>{p.vertical.name}</TextLink>}
        <TextLink to="/projects">Concept studies</TextLink>
        <TextLink to="/locations">Where we work</TextLink>
      </div>
      <CtaBand />
    </>
  );
}
