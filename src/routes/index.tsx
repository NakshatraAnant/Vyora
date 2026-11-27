import { createFileRoute, Link } from "@tanstack/react-router";
import { motion, useScroll, useTransform } from "framer-motion";
import { useRef, useState } from "react";
import { img } from "@/assets/images";
import { getHomeData } from "@/functions/public";
import { imageSrc } from "@/lib/media";
import { organizationJsonLd, seoHead, siteUrlFrom } from "@/lib/seo";
import { Reveal, RevealImage } from "@/components/site/Reveal";
import { ConceptTag, CtaLink, SectionHeading, TextLink } from "@/components/site/Primitives";
import { CtaBand } from "@/components/site/CtaBand";
import { asTo } from "@/components/site/shell";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/")({
  loader: () => getHomeData(),
  head: ({ loaderData, matches }) => {
    const p = loaderData?.["page.home"];
    return seoHead({
      title: p?.seoTitle ?? "VYORA — Spaces That Inspire. Precision That Endures.",
      description: p?.seoDescription ?? "",
      path: "/",
      matches,
      image: p?.heroImage,
      jsonLd: organizationJsonLd(siteUrlFrom(matches)),
    });
  },
  errorComponent: PageError,
  component: Home,
});

type HomeData = Awaited<ReturnType<typeof getHomeData>>;
const useHome = (): HomeData => Route.useLoaderData();

function Home() {
  return (
    <>
      <Hero />
      <Intro />
      <WhatWeDo />
      <SelectedWork />
      <Philosophy />
      <Timeline />
      <Materials />
      <Insights />
      <CtaBand />
    </>
  );
}

const ease = [0.22, 1, 0.36, 1] as const;

function Hero() {
  const c = useHome()["page.home"];
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["0%", "22%"]);
  const fade = useTransform(scrollYProgress, [0, 0.6], [1, 0]);
  return (
    <section
      ref={ref}
      className="relative flex min-h-svh items-end overflow-hidden bg-ink text-ivory"
    >
      <motion.img
        src={imageSrc(c.heroImage, "heroVilla")}
        alt={c.heroAlt}
        fetchPriority="high"
        style={{ y }}
        initial={{ scale: 1.18 }}
        animate={{ scale: 1 }}
        transition={{ duration: 2.6, ease }}
        className="absolute inset-0 h-[120%] w-full object-cover"
      />
      <div className="scrim absolute inset-0" aria-hidden />
      <motion.div
        style={{ opacity: fade }}
        className="container-lux relative grid gap-10 pb-20 pt-40 md:pb-28 lg:grid-cols-12"
      >
        <div className="lg:col-span-8">
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4, duration: 1.2 }}
            className="eyebrow text-stone"
          >
            {c.heroEyebrow}
          </motion.p>
          <h1 className="mt-6 text-[clamp(3rem,8.5vw,8.5rem)] leading-[0.92]">
            {[c.heroLine1, c.heroLine2].map((line, i) => (
              <span key={`${i}-${line}`} className="block overflow-hidden pb-2">
                <motion.span
                  className={`block ${i === 1 ? "italic text-stone" : ""}`}
                  initial={{ y: "110%" }}
                  animate={{ y: 0 }}
                  transition={{ delay: 0.6 + i * 0.18, duration: 1.3, ease }}
                >
                  {line}
                </motion.span>
              </span>
            ))}
          </h1>
        </div>
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.2, duration: 1, ease }}
          className="self-end lg:col-span-4"
        >
          <p className="max-w-sm text-base leading-relaxed text-ivory/80">{c.heroIntro}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <CtaLink to="/what-we-do" variant="light">
              Explore Our Expertise
            </CtaLink>
            <CtaLink to="/contact" variant="outline-light">
              Start a Project
            </CtaLink>
          </div>
        </motion.div>
      </motion.div>
      <div
        className="absolute bottom-8 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-3 md:flex"
        aria-hidden
      >
        <span className="eyebrow text-[0.6rem] text-ivory/60">Scroll</span>
        <span className="relative h-14 w-px overflow-hidden bg-ivory/20">
          <motion.span
            className="absolute inset-x-0 top-0 h-1/2 bg-ivory"
            animate={{ y: ["-100%", "200%"] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
          />
        </span>
      </div>
    </section>
  );
}

function Intro() {
  const c = useHome()["page.home"];
  return (
    <section className="container-lux grid gap-12 py-28 md:py-40 lg:grid-cols-12">
      <div className="lg:col-span-6">
        <SectionHeading
          eyebrow={c.introEyebrow}
          title={
            <>
              {c.introTitle1}
              <br />
              <em className="text-bronze">{c.introTitle2}</em>
            </>
          }
        />
        <Reveal
          delay={0.1}
          className="mt-10 max-w-lg space-y-5 text-lg leading-relaxed text-muted-foreground"
        >
          {c.introParagraphs.map((t, i) => (
            <p key={i}>{t}</p>
          ))}
        </Reveal>
        <Reveal delay={0.2} className="mt-12 grid grid-cols-3 border-t border-border pt-8">
          {c.introWords.map((w) => (
            <p key={w} className="font-serif text-2xl md:text-3xl">
              {w}
            </p>
          ))}
        </Reveal>
      </div>
      <div className="relative lg:col-span-6">
        <RevealImage
          src={img.living}
          alt="Concept living room with travertine and walnut"
          className="aspect-[4/5] lg:ml-16"
        />
        <RevealImage
          src={img.wood}
          alt="Walnut veneer with bronze inlay detail"
          className="absolute -bottom-12 -left-4 hidden aspect-square w-48 border-8 border-background md:block lg:w-64"
        />
      </div>
    </section>
  );
}

function WhatWeDo() {
  const d = useHome();
  const c = d["page.home"];
  const horizon = d["section.horizon"];
  return (
    <section className="bg-ink py-28 text-ivory md:py-40">
      <div className="container-lux">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
          <SectionHeading eyebrow={c.verticalsEyebrow} title={c.verticalsTitle} />
          <Reveal>
            <TextLink to="/what-we-do">All services</TextLink>
          </Reveal>
        </div>
        <div className="mt-20 space-y-28 md:space-y-40">
          {d.verticals.map((v, i) => (
            <article key={v.slug} className="grid items-center gap-10 md:grid-cols-12">
              <div className={`md:col-span-7 ${i % 2 ? "md:order-2" : ""}`}>
                <Link to={asTo(v.to)} aria-label={v.name}>
                  <RevealImage
                    src={imageSrc(v.image.ref)}
                    alt={`${v.name} concept visualisation`}
                    className="aspect-[16/11]"
                  />
                </Link>
              </div>
              <Reveal
                className={`md:col-span-4 ${i % 2 ? "md:order-1 md:col-start-1" : "md:col-start-9"}`}
              >
                <p className="font-serif text-6xl text-bronze">0{i + 1}</p>
                <h3 className="mt-4 text-4xl md:text-5xl">{v.name}</h3>
                <p className="mt-3 text-ivory/90">{v.line}</p>
                <p className="mt-5 text-sm leading-relaxed text-ivory/60">{v.body}</p>
                <div className="mt-8">
                  <TextLink to={asTo(v.to)}>Discover {v.name.replace("VYORA ", "")}</TextLink>
                </div>
              </Reveal>
            </article>
          ))}
        </div>
        <Reveal className="mt-32 border-t border-ivory/15 pt-10">
          <div className="grid gap-8 md:grid-cols-12">
            <div className="md:col-span-4">
              <p className="eyebrow text-bronze">On the horizon</p>
              <p className="mt-4 text-sm text-ivory/60">{horizon.note}</p>
            </div>
            <ul className="flex flex-wrap gap-x-10 gap-y-4 md:col-span-8">
              {horizon.items.map((h) => (
                <li key={h} className="font-serif text-2xl text-ivory/50 md:text-3xl">
                  {h}
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function SelectedWork() {
  const data = useHome();
  const h = data["page.home"];
  const [a, b, c, d] = data.featured;
  const tile = (p: typeof a, cls: string, aspect: string) =>
    p && (
      <Reveal className={cls}>
        <Link to="/projects/$slug" params={{ slug: p.slug }} className="group block">
          <RevealImage
            src={imageSrc(p.image.ref)}
            alt={p.image.alt || `${p.title} — concept visualisation`}
            className={aspect}
          />
          <div className="mt-5 flex items-start justify-between gap-4">
            <div>
              <p className="eyebrow text-muted-foreground">
                {p.category} · {p.location}
              </p>
              <h3 className="mt-2 text-3xl transition-colors group-hover:text-bronze">{p.title}</h3>
            </div>
            {p.nature === "concept" && (
              <ConceptTag className="mt-1 shrink-0 text-muted-foreground" />
            )}
          </div>
        </Link>
      </Reveal>
    );
  return (
    <section className="container-lux py-28 md:py-40">
      <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
        <SectionHeading eyebrow={h.workEyebrow} title={h.workTitle} intro={h.workIntro} />
        <Reveal>
          <TextLink to="/projects">View all projects</TextLink>
        </Reveal>
      </div>
      <div className="mt-20 grid gap-x-10 gap-y-20 md:grid-cols-12">
        {tile(a, "md:col-span-8", "aspect-[16/10]")}
        {tile(b, "md:col-span-4 md:mt-40", "aspect-[3/4]")}
        {tile(c, "md:col-span-5", "aspect-[4/5]")}
        {tile(d, "md:col-span-7 md:mt-24", "aspect-[16/11]")}
      </div>
    </section>
  );
}

function Philosophy() {
  const d = useHome();
  const c = d["page.home"];
  return (
    <section className="bg-muted py-28 md:py-40">
      <div className="container-lux grid gap-16 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-32">
            <SectionHeading
              eyebrow="Our Philosophy"
              title={
                <>
                  {c.philosophyTitle1}
                  <br />
                  <em>{c.philosophyTitle2}</em>
                </>
              }
            />
            <RevealImage
              src={img.facade}
              alt="Fluted sandstone facade detail"
              className="mt-12 aspect-[4/5] max-w-sm"
            />
          </div>
        </div>
        <ol className="lg:col-span-6 lg:col-start-7">
          {d["section.philosophy"].items.map((p, i) => (
            <Reveal key={p.title} delay={i * 0.04}>
              <li className="grid grid-cols-[3rem_minmax(0,1fr)] gap-4 border-t border-border py-10">
                <span className="eyebrow pt-2 text-bronze">0{i + 1}</span>
                <div>
                  <h3 className="text-3xl md:text-4xl">{p.title}</h3>
                  <p className="mt-3 max-w-md leading-relaxed text-muted-foreground">{p.body}</p>
                </div>
              </li>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Timeline() {
  const d = useHome();
  const c = d["page.home"];
  const process = d["section.process"].items;
  const [active, setActive] = useState(0);
  const step = process[active];
  return (
    <section className="container-lux py-28 md:py-40">
      <SectionHeading eyebrow={c.processEyebrow} title={c.processTitle} intro={c.processIntro} />
      <div className="mt-20">
        <div className="relative">
          <div className="absolute left-0 right-0 top-[11px] h-px bg-border" aria-hidden />
          <motion.div
            className="absolute left-0 top-[11px] h-px bg-bronze"
            aria-hidden
            animate={{ width: `${(active / Math.max(process.length - 1, 1)) * 100}%` }}
            transition={{ duration: 0.8, ease }}
          />
          <div
            className="relative grid"
            style={{ gridTemplateColumns: `repeat(${process.length}, minmax(0, 1fr))` }}
            role="tablist"
            aria-label="Delivery stages"
          >
            {process.map((p, i) => (
              <button
                key={p.n}
                role="tab"
                aria-selected={i === active}
                onClick={() => setActive(i)}
                onMouseEnter={() => setActive(i)}
                className="group flex flex-col items-start gap-4 text-left"
              >
                <span
                  className={`h-[23px] w-[23px] rounded-full border transition-all duration-500 ${i <= active ? "border-bronze bg-bronze" : "border-border bg-background"}`}
                />
                <span
                  className={`hidden text-sm transition-colors md:block ${i === active ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"}`}
                >
                  {p.title}
                </span>
              </button>
            ))}
          </div>
        </div>
        {step && (
          <motion.div
            key={step.n}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease }}
            className="mt-16 grid gap-8 md:grid-cols-12"
            role="tabpanel"
          >
            <p className="font-serif text-8xl leading-none text-bronze md:col-span-3 md:text-9xl">
              {step.n}
            </p>
            <div className="md:col-span-6">
              <h3 className="text-4xl md:text-5xl">{step.title}</h3>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted-foreground">
                {step.body}
              </p>
            </div>
          </motion.div>
        )}
      </div>
    </section>
  );
}

function Materials() {
  const d = useHome();
  return (
    <section className="overflow-hidden bg-ink py-28 text-ivory md:py-40">
      <div className="container-lux flex flex-col justify-between gap-8 md:flex-row md:items-end">
        <SectionHeading eyebrow="Materials & Craftsmanship" title={d["page.home"].materialsTitle} />
        <Reveal>
          <TextLink to="/materials">Enter the library</TextLink>
        </Reveal>
      </div>
      <div className="mt-16 flex snap-x snap-mandatory gap-6 overflow-x-auto px-5 pb-6 md:px-10 xl:px-16 [scrollbar-width:thin]">
        {d.materials.map((m, i) => (
          <Reveal
            key={m.slug}
            delay={i * 0.05}
            className="w-[72vw] shrink-0 snap-start sm:w-[42vw] lg:w-[24vw]"
          >
            <figure className="group">
              <RevealImage
                src={imageSrc(m.image.ref)}
                alt={m.image.alt || m.name}
                className={i % 2 ? "aspect-[3/4]" : "aspect-square"}
              />
              <figcaption className="mt-4">
                <p className="font-serif text-2xl">{m.name}</p>
                <p className="mt-1 text-xs text-ivory/50">{m.origin}</p>
              </figcaption>
            </figure>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function Insights() {
  const d = useHome();
  return (
    <section className="container-lux py-28 md:py-40">
      <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
        <SectionHeading eyebrow="Insights" title={d["page.home"].insightsTitle} />
        <Reveal>
          <TextLink to="/insights">Read the journal</TextLink>
        </Reveal>
      </div>
      <div className="mt-16 grid gap-10 md:grid-cols-3">
        {d.articles.map((a, i) => (
          <Reveal key={a.slug} delay={i * 0.08}>
            <Link to="/insights/$slug" params={{ slug: a.slug }} className="group block">
              <RevealImage src={imageSrc(a.image.ref)} alt="" className="aspect-[4/5]" />
              <p className="eyebrow mt-6 text-bronze">
                {a.category}
                {a.isSample ? " · Sample article" : ""}
              </p>
              <h3 className="mt-3 text-2xl leading-snug transition-colors group-hover:text-bronze md:text-3xl">
                {a.title}
              </h3>
              <p className="mt-3 text-sm text-muted-foreground">{a.excerpt}</p>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
