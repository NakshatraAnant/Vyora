import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { img } from "@/assets/images";
import { getHomesPage } from "@/functions/public";
import { imageSrc } from "@/lib/media";
import { breadcrumbJsonLd, seoHead, siteUrlFrom } from "@/lib/seo";
import { PageHero } from "@/components/site/PageHero";
import { Reveal, RevealImage } from "@/components/site/Reveal";
import { ConceptTag, CtaLink, SectionHeading } from "@/components/site/Primitives";
import { Lightbox } from "@/components/site/Lightbox";
import { CtaBand } from "@/components/site/CtaBand";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/homes")({
  loader: () => getHomesPage(),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.seoTitle ?? "VYORA Homes",
      description: loaderData?.seoDescription ?? "",
      path: "/homes",
      matches,
      image: loaderData?.heroImage,
      jsonLd: breadcrumbJsonLd(siteUrlFrom(matches), [
        { name: "Home", path: "/" },
        { name: "VYORA Homes", path: "/homes" },
      ]),
    }),
  errorComponent: PageError,
  component: Homes,
});

// Layout slots for the five-room gallery (fixed editorial composition).
const roomCls = [
  "aspect-[4/3] md:col-span-8 md:aspect-auto md:h-[clamp(24rem,46vw,42rem)]",
  "aspect-[4/5] md:col-span-4 md:aspect-auto md:h-[clamp(24rem,46vw,42rem)]",
  "aspect-[4/3] md:col-span-5 md:aspect-auto md:h-[clamp(20rem,32vw,30rem)]",
  "aspect-[4/5] md:col-span-3 md:aspect-auto md:h-[clamp(20rem,32vw,30rem)]",
  "aspect-[4/3] md:col-span-4 md:aspect-auto md:h-[clamp(20rem,32vw,30rem)]",
];

function Homes() {
  const c = Route.useLoaderData();
  const [open, setOpen] = useState<number | null>(null);
  const rooms = c.rooms.slice(0, 5);
  const gallery = rooms.map((r) => ({ src: imageSrc(r.image), alt: r.title }));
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
        image={imageSrc(c.heroImage, "living")}
        alt={c.heroAlt}
      />
      <section className="container-lux grid gap-12 py-28 md:grid-cols-12 md:py-40">
        <div className="md:col-span-5">
          <SectionHeading eyebrow="For the way you live" title={c.typesTitle} />
        </div>
        <div className="grid gap-x-10 gap-y-10 sm:grid-cols-2 md:col-span-6 md:col-start-7">
          {c.types.map((t) => (
            <Reveal key={t.title} className="border-t border-border pt-6">
              <h3 className="text-2xl">{t.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{t.body}</p>
            </Reveal>
          ))}
        </div>
      </section>
      <section className="container-lux pb-28 md:pb-40">
        <div className="flex flex-col items-start justify-between gap-5 md:flex-row md:items-end">
          <SectionHeading eyebrow="Room by room" title="The rooms we think about most." />
          <ConceptTag className="shrink-0 text-muted-foreground" />
        </div>
        <div className="mt-14 grid gap-6 md:grid-cols-12">
          {rooms.map((r, i) => (
            <button
              key={`${i}-${r.title}`}
              type="button"
              onClick={() => setOpen(i)}
              className={`group relative block overflow-hidden text-left ${roomCls[i] ?? roomCls[4]}`}
            >
              <RevealImage src={imageSrc(r.image)} alt="" className="absolute inset-0" />
              <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-ink/90 to-transparent p-6 pt-20 text-ivory">
                <p className="font-serif text-2xl">{r.title}</p>
                <p className="text-sm text-ivory/85">{r.body}</p>
              </div>
            </button>
          ))}
        </div>
      </section>
      <section className="bg-ink py-28 text-ivory md:py-40">
        <div className="container-lux grid items-center gap-14 md:grid-cols-2">
          <RevealImage src={img.courtyard} alt="Villa courtyard concept" className="aspect-[4/5]" />
          <Reveal>
            <p className="eyebrow text-bronze">An illustrative story</p>
            <h2 className="mt-6 text-4xl leading-tight md:text-6xl">{c.storyTitle}</h2>
            <p className="mt-6 leading-relaxed text-ivory/70">{c.storyBody}</p>
            <CtaLink to="/contact" variant="light" className="mt-10">
              Begin your home
            </CtaLink>
          </Reveal>
        </div>
      </section>
      <Lightbox images={gallery} index={open} onClose={() => setOpen(null)} onIndex={setOpen} />
      <CtaBand image={img.bedroom} />
    </>
  );
}
