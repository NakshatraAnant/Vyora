import { createFileRoute, Link } from "@tanstack/react-router";
import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { responsive } from "@/assets/variants";
import { getHomeData } from "@/functions/public";
import { imageSrc } from "@/lib/media";
import { DURATION, EASE } from "@/lib/motion";
import { organizationJsonLd, seoHead, siteUrlFrom } from "@/lib/seo";
import { CompareSlider } from "@/components/site/CompareSlider";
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
      <Study />
      <Practice />
      <SelectedWork />
      <Materials />
      <Process />
      <Testimonials />
      <Begin />
      <Insights />
      <CtaBand />
    </>
  );
}

function Hero() {
  const c = useHome()["page.home"];
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["0%", "14%"]);
  return (
    <section
      ref={ref}
      className="relative flex min-h-svh items-end overflow-hidden bg-ink text-ivory"
    >
      <motion.img
        sizes="100vw"
        {...responsive(imageSrc(c.heroImage, "heroVilla"))}
        alt={c.heroAlt}
        fetchPriority="high"
        style={{ y }}
        initial={{ scale: 1.08 }}
        animate={{ scale: 1 }}
        transition={{ duration: 2.2, ease: EASE }}
        className="absolute inset-0 h-[114%] w-full object-cover"
      />
      <div className="scrim absolute inset-0" aria-hidden />
      <div className="container-lux relative grid gap-10 pb-14 pt-40 md:pb-20 lg:grid-cols-12 lg:items-end">
        <h1 className="text-[clamp(3rem,8.2vw,8.5rem)] leading-[0.92] lg:col-span-8">
          {[c.heroLine1, c.heroLine2].map((line, i) => (
            <span key={`${i}-${line}`} className="block overflow-hidden pb-[0.08em]">
              <motion.span
                className={`block ${i === 1 ? "italic text-stone" : ""}`}
                initial={{ y: "60%" }}
                animate={{ y: 0 }}
                transition={{ delay: i * 0.12, duration: DURATION.slow, ease: EASE }}
              >
                {line}
              </motion.span>
            </span>
          ))}
        </h1>
        <div className="lg:col-span-4">
          <p className="max-w-sm text-base leading-relaxed text-ivory/85 md:text-lg">
            {c.heroIntro}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <CtaLink to="/contact" variant="light">
              Start a project
            </CtaLink>
            <CtaLink to="/projects" variant="outline-light">
              See the studies
            </CtaLink>
          </div>
        </div>
      </div>
    </section>
  );
}

function Intro() {
  const c = useHome()["page.home"];
  return (
    <section className="container-lux grid gap-12 py-24 md:py-36 lg:grid-cols-12">
      <Reveal className="lg:col-span-7">
        <h2 className="text-5xl leading-[1.02] md:text-7xl">
          {c.introTitle1}
          <br />
          <em className="text-bronze">{c.introTitle2}</em>
        </h2>
      </Reveal>
      <Reveal
        delay={0.08}
        className="space-y-5 text-lg leading-relaxed text-muted-foreground lg:col-span-4 lg:col-start-9 lg:pt-4"
      >
        {c.introParagraphs.map((t, i) => (
          <p key={i}>{t}</p>
        ))}
        <TextLink to="/about">About VYORA</TextLink>
      </Reveal>
    </section>
  );
}

/** One concept shown as a line drawing and as a finished room. */
function Study() {
  const s = useHome().study;
  if (!s) return null;
  const { comparison: x } = s;
  return (
    <section className="container-lux pb-24 md:pb-36">
      <CompareSlider
        before={{ src: imageSrc(x.before.ref), alt: x.before.alt }}
        after={{ src: imageSrc(x.after.ref), alt: x.after.alt }}
        beforeLabel={x.beforeLabel}
        afterLabel={x.afterLabel}
        className="aspect-[4/5] sm:aspect-[3/2]"
      />
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <h2 className="text-3xl md:text-4xl lg:col-span-4">From line to light</h2>
        <p className="max-w-2xl leading-relaxed text-muted-foreground lg:col-span-5">{s.concept}</p>
        <div className="lg:col-span-3 lg:text-right">
          <Link
            to="/projects/$slug"
            params={{ slug: s.slug }}
            className="link-underline pb-1 text-sm font-medium"
          >
            {s.title}, a concept study
          </Link>
        </div>
      </div>
    </section>
  );
}

function Practice() {
  const d = useHome();
  const c = d["page.home"];
  const horizon = d["section.horizon"];
  const [lead, ...others] = d.verticals;
  return (
    <section className="bg-ink pb-24 text-ivory md:pb-36">
      {lead && (
        <Link to={asTo(lead.to)} className="group relative block">
          <RevealImage
            src={imageSrc(lead.image.ref)}
            alt={lead.image.alt}
            sizes="100vw"
            className="h-[70svh] md:h-[92svh]"
          />
          <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/20 to-transparent" />
          <div className="container-lux absolute inset-x-0 bottom-0 grid gap-6 pb-12 lg:grid-cols-12 lg:items-end">
            <h2 className="text-5xl md:text-8xl lg:col-span-7">{lead.name}</h2>
            <p className="max-w-md text-lg text-ivory/85 lg:col-span-5">{lead.line}</p>
          </div>
        </Link>
      )}
      <div className="container-lux">
        <div className="mt-16 grid gap-x-10 gap-y-16 md:mt-24 md:grid-cols-12">
          {others.map((v, i) => (
            <Link
              key={v.slug}
              to={asTo(v.to)}
              className={`group block ${i % 2 ? "md:col-span-5 md:mt-32" : "md:col-span-7"}`}
            >
              <RevealImage
                src={imageSrc(v.image.ref)}
                alt={v.image.alt}
                className={i % 2 ? "aspect-[4/5]" : "aspect-[5/4]"}
              />
              <h2 className="mt-6 text-4xl group-hover:text-bronze md:text-5xl">{v.name}</h2>
              <p className="mt-3 max-w-md text-ivory/75">{v.line}</p>
            </Link>
          ))}
        </div>
        <Reveal className="mt-20 grid gap-6 border-t border-ivory/20 pt-8 md:grid-cols-12">
          <p className="text-sm text-ivory/75 md:col-span-4">{horizon.note}</p>
          <p className="font-serif text-2xl text-ivory/75 md:col-span-8">
            {horizon.items.join(" · ")}
          </p>
        </Reveal>
        <div className="mt-12">
          <TextLink to="/what-we-do">{c.verticalsTitle ? "All services" : "Services"}</TextLink>
        </div>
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
      <Link
        to="/projects/$slug"
        params={{ slug: p.slug }}
        className={`group block self-start ${cls}`}
      >
        <RevealImage src={imageSrc(p.image.ref)} alt={p.image.alt || p.title} className={aspect} />
        <div className="mt-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div>
            <h3 className="text-3xl transition-colors group-hover:text-bronze">{p.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {[p.category, p.location].filter(Boolean).join(", ")}
            </p>
          </div>
          {p.nature === "concept" && <ConceptTag className="shrink-0 text-muted-foreground" />}
        </div>
      </Link>
    );
  return (
    <section className="container-lux py-24 md:py-36">
      <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
        <SectionHeading title={h.workTitle} intro={h.workIntro} />
        <TextLink to="/projects">View all projects</TextLink>
      </div>
      <div className="mt-16 grid gap-x-10 gap-y-16 md:grid-cols-12">
        {tile(a, "md:col-span-8", "aspect-[16/10]")}
        {tile(b, "md:col-span-4 md:mt-40", "aspect-[3/4]")}
        {tile(c, "md:col-span-5", "aspect-[4/5]")}
        {tile(d, "md:col-span-7 md:mt-24", "aspect-[16/11]")}
      </div>
    </section>
  );
}

function Materials() {
  const d = useHome();
  return (
    <section className="overflow-hidden bg-muted py-24 md:py-36">
      <div className="container-lux flex flex-col justify-between gap-8 md:flex-row md:items-end">
        <SectionHeading title={d["page.home"].materialsTitle} />
        <TextLink to="/materials">Enter the library</TextLink>
      </div>
      <ul
        className="mt-14 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-6 [scrollbar-width:thin] md:scroll-px-10 md:px-10 xl:scroll-px-16 xl:px-16"
        aria-label="Materials"
      >
        {d.materials.map((m) => (
          <li key={m.slug} className="w-[62vw] shrink-0 snap-start sm:w-[34vw] lg:w-[21vw]">
            <Link to="/materials/$slug" params={{ slug: m.slug }} className="group block">
              <RevealImage
                src={imageSrc(m.image.ref)}
                alt={m.image.alt || m.name}
                sizes="(min-width: 64rem) 21vw, (min-width: 40rem) 34vw, 62vw"
                className="aspect-[4/5]"
              />
              <p className="mt-4 font-serif text-2xl group-hover:text-bronze">{m.name}</p>
              <p className="mt-1 text-sm text-muted-foreground">{m.origin}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Process() {
  const d = useHome();
  const c = d["page.home"];
  return (
    <section className="container-lux grid gap-14 py-24 md:py-36 lg:grid-cols-12">
      <div className="lg:col-span-5">
        <div className="lg:sticky lg:top-32">
          <SectionHeading title={c.processTitle} intro={c.processIntro} />
          <div className="mt-8">
            <TextLink to="/process">How a project runs</TextLink>
          </div>
        </div>
      </div>
      <ol className="lg:col-span-6 lg:col-start-7">
        {d["section.process"].items.map((p) => (
          <li
            key={p.n}
            className="grid grid-cols-[3rem_minmax(0,1fr)] border-t border-border py-6 first:border-t-0 first:pt-0"
          >
            <span className="pt-1.5 text-sm text-bronze">{p.n}</span>
            <div>
              <h3 className="text-2xl md:text-3xl">{p.title}</h3>
              <p className="mt-2 max-w-md leading-relaxed text-muted-foreground">{p.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Only genuine quotes with consent on file reach this section; it is absent until then. */
function Testimonials() {
  const items = useHome().testimonials;
  if (!items.length) return null;
  return (
    <section className="bg-ink py-24 text-ivory md:py-36" aria-label="What clients say">
      <div className="container-lux grid gap-16 md:grid-cols-2">
        {items.map((t) => (
          <figure key={t.quote}>
            <blockquote className="font-serif text-3xl leading-snug">{t.quote}</blockquote>
            <figcaption className="mt-5 text-sm text-ivory/75">
              {[t.name, t.context].filter(Boolean).join(", ")}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

const BEGIN = [
  {
    to: "/inspiration",
    title: "Collect ideas",
    body: "Room studies with their palettes and materials. Save the ones you like.",
  },
  {
    to: "/brief",
    title: "Write a brief",
    body: "Ten questions that become one page you can keep or send.",
  },
  {
    to: "/estimate",
    title: "Think about budget",
    body: "Set out area, scope and finish before you talk numbers.",
  },
  {
    to: "/consultation",
    title: "Meet us",
    body: "Pick a place and up to three dates. We confirm the time with you.",
  },
] as const;

function Begin() {
  return (
    <section className="container-lux pb-24 md:pb-36">
      <SectionHeading title="Not ready to call yet?" />
      <ul className="mt-12 border-t border-border">
        {BEGIN.map((b) => (
          <li key={b.to} className="border-b border-border">
            <Link
              to={b.to}
              className="group grid gap-2 py-7 transition-colors hover:text-bronze md:grid-cols-12 md:items-baseline"
            >
              <span className="font-serif text-3xl md:col-span-5 md:text-4xl">{b.title}</span>
              <span className="text-muted-foreground md:col-span-6">{b.body}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Insights() {
  const d = useHome();
  const [first, ...rest] = d.articles;
  if (!first) return null;
  const meta = (a: typeof first) => `${a.category}${a.isSample ? ", sample article" : ""}`;
  return (
    <section className="container-lux pb-24 md:pb-36">
      <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
        <SectionHeading title={d["page.home"].insightsTitle} />
        <TextLink to="/insights">Read the journal</TextLink>
      </div>
      <div className="mt-14 grid gap-10 lg:grid-cols-12">
        <Link
          to="/insights/$slug"
          params={{ slug: first.slug }}
          className="group block lg:col-span-7"
        >
          <RevealImage src={imageSrc(first.image.ref)} alt="" className="aspect-[3/2]" />
          <h3 className="mt-6 text-4xl leading-tight group-hover:text-bronze">{first.title}</h3>
          <p className="mt-2 text-sm text-muted-foreground">{meta(first)}</p>
          <p className="mt-4 max-w-lg text-muted-foreground">{first.excerpt}</p>
        </Link>
        <div className="divide-y divide-border lg:col-span-4 lg:col-start-9">
          {rest.map((a) => (
            <Link
              key={a.slug}
              to="/insights/$slug"
              params={{ slug: a.slug }}
              className="group block py-8 first:pt-0"
            >
              <h3 className="text-3xl leading-tight group-hover:text-bronze">{a.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{meta(a)}</p>
              <p className="mt-3 text-muted-foreground">{a.excerpt}</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
