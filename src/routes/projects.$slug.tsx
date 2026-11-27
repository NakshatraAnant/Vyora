import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { getProjectDetail } from "@/functions/public";
import { imageSrc } from "@/lib/media";
import { breadcrumbJsonLd, seoHead, siteUrlFrom } from "@/lib/seo";
import { PageHero } from "@/components/site/PageHero";
import { Reveal, RevealImage } from "@/components/site/Reveal";
import { ConceptTag, TextLink } from "@/components/site/Primitives";
import { Lightbox } from "@/components/site/Lightbox";
import { CtaBand } from "@/components/site/CtaBand";

const NATURE_LABEL = {
  concept: "Illustrative design concept",
  in_progress: "In progress",
  completed: "Completed project",
} as const;

export const Route = createFileRoute("/projects/$slug")({
  loader: async ({ params }) => {
    const project = await getProjectDetail({ data: { slug: params.slug } });
    if (!project) throw notFound();
    return { project };
  },
  head: ({ loaderData, matches, params }) => {
    const p = loaderData?.project;
    if (!p) return { meta: [{ title: "Project — VYORA" }, { name: "robots", content: "noindex" }] };
    const base = siteUrlFrom(matches);
    return seoHead({
      title: p.seoTitle || p.title,
      description: p.seoDescription || p.summary,
      path: `/projects/${params.slug}`,
      matches,
      image: p.image.ref,
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "CreativeWork",
          name: p.title,
          description: p.summary,
          creativeWorkStatus: NATURE_LABEL[p.nature],
          ...(p.location ? { locationCreated: p.location } : {}),
        },
        breadcrumbJsonLd(base, [
          { name: "Projects", path: "/projects" },
          { name: p.title, path: `/projects/${params.slug}` },
        ]),
      ],
    });
  },
  notFoundComponent: () => (
    <div className="container-lux py-48 text-center">
      <h1 className="text-5xl">Project not found</h1>
      <div className="mt-8">
        <TextLink to="/projects">Back to projects</TextLink>
      </div>
    </div>
  ),
  errorComponent: () => (
    <div className="container-lux py-48 text-center">
      <h1 className="text-4xl">This project didn't load.</h1>
    </div>
  ),
  component: ProjectDetail,
});

function ProjectDetail() {
  const { project: p } = Route.useLoaderData();
  const [open, setOpen] = useState<number | null>(null);
  const gallery = p.gallery.map((g, i) => ({
    src: imageSrc(g.ref),
    alt: g.alt || `${p.title} — view ${i + 1}`,
  }));
  const isConcept = p.nature === "concept";
  return (
    <>
      <PageHero
        eyebrow={`${p.category} · ${p.location}`}
        title={p.title}
        intro={p.summary}
        image={imageSrc(p.image.ref)}
        alt={p.image.alt || `${p.title} concept`}
      >
        {isConcept && <ConceptTag className="mt-8 text-ivory/80" />}
      </PageHero>
      <section className="container-lux grid gap-14 py-24 md:grid-cols-12 md:py-32">
        <Reveal className="md:col-span-4">
          <dl className="space-y-6 border-t border-border pt-6 text-sm">
            <div>
              <dt className="eyebrow text-muted-foreground">Category</dt>
              <dd className="mt-1 text-lg">{p.category}</dd>
            </div>
            <div>
              <dt className="eyebrow text-muted-foreground">Location</dt>
              <dd className="mt-1 text-lg">{p.location}</dd>
            </div>
            {p.propertyType && (
              <div>
                <dt className="eyebrow text-muted-foreground">Property type</dt>
                <dd className="mt-1 text-lg">{p.propertyType}</dd>
              </div>
            )}
            {p.areaSqft && (
              <div>
                <dt className="eyebrow text-muted-foreground">Area</dt>
                <dd className="mt-1 text-lg">{p.areaSqft.toLocaleString("en-IN")} sq ft</dd>
              </div>
            )}
            {p.designStyle && (
              <div>
                <dt className="eyebrow text-muted-foreground">Design style</dt>
                <dd className="mt-1 text-lg">{p.designStyle}</dd>
              </div>
            )}
            {p.palette.length > 0 && (
              <div>
                <dt className="eyebrow text-muted-foreground">Material palette</dt>
                <dd className="mt-1 text-lg">{p.palette.join(", ")}</dd>
              </div>
            )}
            <div>
              <dt className="eyebrow text-muted-foreground">Status</dt>
              <dd className="mt-1 text-lg">{NATURE_LABEL[p.nature]}</dd>
            </div>
          </dl>
        </Reveal>
        <Reveal className="space-y-6 md:col-span-7 md:col-start-6">
          {p.narrative.map((t, i) => (
            <p
              key={i}
              className={
                i === 0
                  ? "font-serif text-3xl leading-snug md:text-4xl"
                  : "text-lg leading-relaxed text-muted-foreground"
              }
            >
              {t}
            </p>
          ))}
        </Reveal>
      </section>
      {gallery.length > 0 && (
        <section className="container-lux grid gap-6 pb-28 md:grid-cols-2">
          {gallery.map((g, i) => (
            <button
              key={g.src + i}
              type="button"
              onClick={() => setOpen(i)}
              aria-label={`Open ${g.alt}`}
              className={i === 0 ? "md:col-span-2" : ""}
            >
              <RevealImage
                src={g.src}
                alt={g.alt}
                className={i === 0 ? "aspect-[21/9]" : "aspect-[4/3]"}
              />
            </button>
          ))}
        </section>
      )}
      {p.next && (
        <Link
          to="/projects/$slug"
          params={{ slug: p.next.slug }}
          className="group relative block overflow-hidden bg-ink text-ivory"
        >
          <img
            src={imageSrc(p.next.image.ref)}
            alt=""
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover opacity-40 transition-all duration-[1600ms] group-hover:scale-105 group-hover:opacity-60"
          />
          <div className="container-lux relative py-28">
            <p className="eyebrow text-stone">{isConcept ? "Next concept" : "Next project"}</p>
            <p className="mt-4 font-serif text-5xl md:text-7xl">{p.next.title}</p>
          </div>
        </Link>
      )}
      <Lightbox images={gallery} index={open} onClose={() => setOpen(null)} onIndex={setOpen} />
      <CtaBand />
    </>
  );
}
