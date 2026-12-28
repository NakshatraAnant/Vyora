import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import type { PublicProject } from "@/server/modules/portfolio.service.server";
import { imageSrc, type ImageDto } from "@/lib/media";
import { videoEmbed } from "@/lib/video";
import { CompareSlider } from "./CompareSlider";
import { CtaBand } from "./CtaBand";
import { Img } from "./Img";
import { Lightbox } from "./Lightbox";
import { PageHero } from "./PageHero";
import { ConceptTag } from "./Primitives";
import { Reveal, RevealImage } from "./Reveal";

export const NATURE_LABEL = {
  concept: "Concept, not built",
  in_progress: "In progress",
  completed: "Completed project",
} as const;

type SectionKey =
  "story" | "compare" | "gallery" | "problems" | "materials" | "plans" | "phases" | "film";

/**
 * One template per kind of project. Each leads with what matters for that kind: a villa with
 * its images, an apartment with the plan, a workplace with the problem solved, a bespoke
 * piece with its materials.
 */
const TEMPLATE_ORDER: Record<PublicProject["template"], SectionKey[]> = {
  residential: ["story", "gallery", "compare", "problems", "materials", "plans", "phases", "film"],
  villa: ["gallery", "story", "compare", "materials", "problems", "plans", "phases", "film"],
  apartment: ["story", "plans", "compare", "problems", "gallery", "materials", "phases", "film"],
  workplace: ["story", "problems", "compare", "gallery", "plans", "phases", "materials", "film"],
  commercial: ["story", "problems", "gallery", "phases", "compare", "materials", "plans", "film"],
  bespoke: ["story", "materials", "gallery", "problems", "compare", "phases", "plans", "film"],
};
const TITLES: Record<SectionKey, string> = {
  story: "The idea",
  compare: "Before and after",
  gallery: "Images",
  problems: "Problems and answers",
  materials: "Materials",
  plans: "Plans",
  phases: "Timeline",
  film: "Film",
};
/** Image proportions by template: wide for villas and offices, tall for flats and objects. */
const WIDE = new Set<PublicProject["template"]>(["villa", "workplace", "commercial"]);

export function ProjectView({ project: p }: { project: PublicProject }) {
  const cs = p.caseStudy;
  const concept = p.nature === "concept";
  const [open, setOpen] = useState<number | null>(null);
  const shot = (g: ImageDto, i: number, what: string) => ({
    src: imageSrc(g.ref),
    alt: g.alt || `${p.title}, ${what} ${i + 1}`,
  });
  // The cover already fills the top of the page.
  const views = p.gallery.length > 2 ? p.gallery.filter((g) => g.ref !== p.image.ref) : p.gallery;
  const gallery = views.map((g, i) => shot(g, i, "view"));
  const plans = cs.floorPlans.map((g, i) => shot(g, i, "plan"));
  const all = [...gallery, ...plans];
  const film = videoEmbed(cs.videoUrl);

  const facts = [
    ["City", cs.city],
    ["Location", cs.city === p.location ? "" : p.location],
    ["Category", p.category],
    ["Property", p.propertyType],
    ["Area", p.areaSqft ? `${p.areaSqft.toLocaleString("en-IN")} sq ft` : ""],
    ["Style", p.designStyle],
    ["Duration", cs.duration],
    ["Budget", cs.budgetBand],
    ["Status", NATURE_LABEL[p.nature]],
  ].filter(([, v]) => v);

  const sections: Record<SectionKey, ReactNode> = {
    story: (p.narrative.length > 0 || cs.concept) && (
      <div className="container-lux grid gap-14 md:grid-cols-12">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 self-start border-t border-foreground/30 pt-6 text-sm md:col-span-4 md:grid-cols-1">
          {facts.map(([k, v]) => (
            <div key={k} className="md:grid md:grid-cols-[6rem_1fr] md:items-baseline">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="mt-0.5 text-base">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="space-y-6 md:col-span-7 md:col-start-6">
          <h2 className="sr-only">{TITLES.story}</h2>
          {[cs.concept, ...p.narrative].filter(Boolean).map((t, i) => (
            <p
              key={i}
              className={
                i === 0
                  ? "font-serif text-3xl leading-snug md:text-4xl"
                  : "max-w-xl text-lg leading-relaxed text-muted-foreground"
              }
            >
              {t}
            </p>
          ))}
          {cs.scope.length > 0 && (
            <p className="max-w-xl border-t border-border pt-6 text-sm leading-relaxed">
              <span className="text-muted-foreground">Design scope: </span>
              {cs.scope.join(", ")}
            </p>
          )}
        </div>
      </div>
    ),
    compare: cs.comparisons.length > 0 && (
      <div className="container-lux space-y-16">
        <h2 className="text-4xl md:text-5xl">
          {concept ? "From drawing to room" : TITLES.compare}
        </h2>
        {cs.comparisons.map((x, i) => (
          <CompareSlider
            key={i}
            before={shot(x.before, i, x.beforeLabel)}
            after={shot(x.after, i, x.afterLabel)}
            beforeLabel={x.beforeLabel}
            afterLabel={x.afterLabel}
            caption={x.caption || undefined}
            className="aspect-[4/5] sm:aspect-[3/2]"
          />
        ))}
      </div>
    ),
    gallery: gallery.length > 0 && (
      <div className="container-lux grid gap-4 md:grid-cols-12 md:gap-6">
        <h2 className="sr-only">{TITLES.gallery}</h2>
        {gallery.map((g, i) => {
          const wide = WIDE.has(p.template);
          const first = i === 0;
          const left = i % 2 === 1;
          const alone = left && i === gallery.length - 1;
          const span = first || alone ? "md:col-span-12" : left ? "md:col-span-7" : "md:col-span-5";
          const aspect = first
            ? wide
              ? "aspect-[4/3] md:aspect-[21/9]"
              : "aspect-[4/5] md:aspect-[16/9]"
            : alone
              ? "aspect-[4/3] md:aspect-[2/1]"
              : "aspect-[4/3] md:aspect-auto md:h-[32rem]";
          return (
            <button
              key={g.src + i}
              type="button"
              onClick={() => setOpen(i)}
              aria-label={`Open image: ${g.alt}`}
              className={`block w-full cursor-zoom-in ${span}`}
            >
              <RevealImage
                src={g.src}
                alt=""
                sizes={first ? "100vw" : "(min-width: 48rem) 55vw, 100vw"}
                className={aspect}
              />
            </button>
          );
        })}
      </div>
    ),
    problems: cs.challenges.length > 0 && (
      <div className="bg-ink py-20 text-ivory md:py-28">
        <div className="container-lux">
          <h2 className="text-4xl md:text-5xl">{TITLES.problems}</h2>
          <div className="mt-12 divide-y divide-ivory/20 border-y border-ivory/20">
            {cs.challenges.map((c) => (
              <div key={c.challenge} className="grid gap-4 py-10 md:grid-cols-12">
                <h3 className="text-2xl leading-snug md:col-span-5 md:text-3xl">{c.challenge}</h3>
                <p className="max-w-xl leading-relaxed text-ivory/80 md:col-span-6 md:col-start-7">
                  {c.solution}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    materials: (cs.materialBoard.length > 0 || p.palette.length > 0) && (
      <div className="container-lux grid gap-10 md:grid-cols-12">
        <div className="md:col-span-4">
          <h2 className="text-4xl md:text-5xl">{TITLES.materials}</h2>
          {p.palette.length > 0 && (
            <p className="mt-5 max-w-xs text-muted-foreground">{p.palette.join(", ")}</p>
          )}
        </div>
        <ul className="grid grid-cols-2 gap-4 md:col-span-8 lg:grid-cols-3">
          {cs.materialBoard.map((m, i) => (
            <li key={m.name} className={i % 3 === 1 ? "lg:mt-16" : ""}>
              {m.image && (
                <RevealImage
                  src={imageSrc(m.image.ref)}
                  alt={m.image.alt || m.name}
                  sizes="(min-width: 64rem) 20vw, 45vw"
                  className="aspect-[4/5]"
                />
              )}
              <p className="mt-3 font-serif text-xl">{m.name}</p>
              <p className="text-sm text-muted-foreground">{m.use}</p>
            </li>
          ))}
        </ul>
      </div>
    ),
    plans: plans.length > 0 && (
      <div className="container-lux">
        <h2 className="text-4xl md:text-5xl">{TITLES.plans}</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {plans.map((g, i) => (
            <button
              key={g.src}
              type="button"
              onClick={() => setOpen(gallery.length + i)}
              aria-label={`Open plan: ${g.alt}`}
              className="cursor-zoom-in border border-border bg-card p-6"
            >
              <Img src={g.src} alt="" className="mx-auto max-h-[36rem] w-auto" />
            </button>
          ))}
        </div>
      </div>
    ),
    phases: cs.phases.length > 0 && (
      <div className="container-lux">
        <h2 className="text-4xl md:text-5xl">{TITLES.phases}</h2>
        <ol className="mt-12 border-l border-foreground/30">
          {cs.phases.map((f) => (
            <li key={f.title} className="relative grid gap-2 pb-12 pl-8 last:pb-0 md:grid-cols-12">
              <span
                aria-hidden
                className="absolute -left-[5px] top-2.5 h-[9px] w-[9px] rounded-full bg-bronze"
              />
              <p className="pt-1 text-sm text-muted-foreground md:col-span-3">{f.when}</p>
              <div className="md:col-span-8">
                <h3 className="text-2xl md:text-3xl">{f.title}</h3>
                <p className="mt-2 max-w-xl text-muted-foreground">{f.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    ),
    film: film && (
      <div className="container-lux">
        <h2 className="text-4xl md:text-5xl">{TITLES.film}</h2>
        <div className="mt-10 aspect-video bg-ink">
          {film.kind === "file" ? (
            <video controls preload="none" className="h-full w-full" src={film.src} />
          ) : (
            <iframe
              src={film.src}
              title={`${p.title} film`}
              loading="lazy"
              allow="fullscreen; picture-in-picture"
              className="h-full w-full"
            />
          )}
        </div>
      </div>
    ),
  };
  const shown = TEMPLATE_ORDER[p.template].filter((k) => sections[k]);
  const jump = shown.filter((k) => k !== "story" && k !== "gallery");

  return (
    <>
      <PageHero
        eyebrow={[p.category, cs.city || p.location].filter(Boolean).join(", ")}
        title={p.title}
        intro={p.summary}
        image={imageSrc(p.image.ref)}
        alt={p.image.alt || p.title}
        tall={p.template === "villa"}
      >
        {concept && <ConceptTag className="mt-6 text-ivory" />}
      </PageHero>
      {jump.length > 1 && (
        <nav
          aria-label="In this project"
          className="container-lux flex gap-6 overflow-x-auto border-b border-border py-4 text-sm [scrollbar-width:none]"
        >
          {jump.map((k) => (
            <a key={k} href={`#${k}`} className="link-underline shrink-0 pb-0.5">
              {k === "compare" && concept ? "Drawing to room" : TITLES[k]}
            </a>
          ))}
        </nav>
      )}
      <div className="space-y-20 py-16 md:space-y-28 md:py-24">
        {shown.map((k) => (
          <section key={k} id={k} className="scroll-mt-28">
            {sections[k]}
          </section>
        ))}
      </div>
      {p.related.length > 0 && (
        <section className="container-lux pb-24 md:pb-32">
          <h2 className="text-4xl md:text-5xl">Related projects</h2>
          <div className="mt-10 grid gap-10 md:grid-cols-2">
            {p.related.map((r) => (
              <Link
                key={r.slug}
                to="/projects/$slug"
                params={{ slug: r.slug }}
                className="group block"
              >
                <RevealImage
                  src={imageSrc(r.image.ref)}
                  alt={r.image.alt || r.title}
                  className="aspect-[3/2]"
                />
                <h3 className="mt-4 text-3xl group-hover:text-bronze">{r.title}</h3>
                <p className="text-sm text-muted-foreground">
                  {[r.category, r.nature === "concept" ? "concept" : ""].filter(Boolean).join(", ")}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
      {p.next && (
        <Link
          to="/projects/$slug"
          params={{ slug: p.next.slug }}
          className="group relative block overflow-hidden bg-ink text-ivory"
        >
          <Img
            src={imageSrc(p.next.image.ref)}
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-40 transition-opacity duration-700 group-hover:opacity-60"
          />
          <Reveal className="container-lux relative py-24">
            <p className="text-sm text-stone">Next project</p>
            <p className="mt-3 font-serif text-5xl md:text-7xl">{p.next.title}</p>
          </Reveal>
        </Link>
      )}
      <Lightbox
        images={all}
        index={open}
        onClose={() => setOpen(null)}
        onIndex={setOpen}
        note={concept ? "Concept visualisation" : ""}
      />
      <CtaBand />
    </>
  );
}
