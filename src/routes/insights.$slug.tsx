import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { motion, useScroll } from "framer-motion";
import { getArticleDetail } from "@/functions/public";
import { imageSrc } from "@/lib/media";
import { breadcrumbJsonLd, seoHead, siteUrlFrom } from "@/lib/seo";
import { Reveal } from "@/components/site/Reveal";
import { TextLink } from "@/components/site/Primitives";
import { Markdown, parseMarkdown } from "@/components/site/Markdown";

export const Route = createFileRoute("/insights/$slug")({
  loader: async ({ params }) => {
    const article = await getArticleDetail({ data: { slug: params.slug } });
    if (!article) throw notFound();
    return { article };
  },
  head: ({ loaderData, matches, params }) => {
    const a = loaderData?.article;
    if (!a) return { meta: [{ title: "Article — VYORA" }, { name: "robots", content: "noindex" }] };
    const base = siteUrlFrom(matches);
    const head = seoHead({
      title: a.seoTitle || a.title,
      description: a.seoDescription || a.excerpt,
      path: `/insights/${params.slug}`,
      matches,
      image: a.image.ref,
      type: "article",
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "Article",
          headline: a.title,
          description: a.excerpt,
          datePublished: a.publishedAt ?? undefined,
          dateModified: a.updatedAt,
          author: a.author
            ? { "@type": "Person", name: a.author.name }
            : { "@type": "Organization", name: "VYORA" },
          publisher: { "@type": "Organization", name: "VYORA" },
          mainEntityOfPage: `${base}/insights/${params.slug}`,
        },
        breadcrumbJsonLd(base, [
          { name: "Insights", path: "/insights" },
          { name: a.title, path: `/insights/${params.slug}` },
        ]),
      ],
    });
    if (a.publishedAt)
      head.meta.push({ property: "article:published_time", content: a.publishedAt });
    return head;
  },
  notFoundComponent: () => (
    <div className="container-lux py-48 text-center">
      <h1 className="text-5xl">Article not found</h1>
      <div className="mt-8">
        <TextLink to="/insights">Back to the journal</TextLink>
      </div>
    </div>
  ),
  errorComponent: () => (
    <div className="container-lux py-48 text-center">
      <h1 className="text-4xl">This article didn't load.</h1>
    </div>
  ),
  component: Article,
});

function Article() {
  const { article: a } = Route.useLoaderData();
  const { scrollYProgress } = useScroll();
  const blocks = parseMarkdown(a.body);
  return (
    <article>
      <motion.div
        style={{ scaleX: scrollYProgress }}
        className="fixed inset-x-0 top-20 z-40 h-0.5 origin-left bg-bronze"
        aria-hidden
      />
      <header className="relative min-h-[80svh] overflow-hidden bg-ink text-ivory">
        <img
          src={imageSrc(a.image.ref)}
          alt=""
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="scrim absolute inset-0" aria-hidden />
        <div className="container-lux relative flex min-h-[80svh] max-w-5xl flex-col justify-end pb-16 pt-40">
          <p className="eyebrow text-stone">
            {a.category} · {a.minutes} min read{a.isSample ? " · Sample article" : ""}
          </p>
          <h1 className="mt-6 text-5xl leading-[1] md:text-7xl">{a.title}</h1>
          {a.author && (
            <p className="mt-6 text-sm text-ivory/70">
              By {a.author.name}
              {a.author.roleTitle ? `, ${a.author.roleTitle}` : ""}
            </p>
          )}
        </div>
      </header>
      <div className="container-lux max-w-3xl py-20 md:py-28">
        <p className="font-serif text-3xl leading-snug md:text-4xl">{a.excerpt}</p>
        <div className="mt-12 space-y-7 text-lg leading-[1.85] text-foreground/85">
          {blocks.map((b, i) => (
            <Reveal key={i}>
              <Markdown
                source={serialize(b)}
                dropCap={i === 0 && b.kind === "p"}
                className="space-y-7"
              />
            </Reveal>
          ))}
        </div>
        {a.isSample && (
          <p className="mt-16 border-t border-border pt-6 text-xs text-muted-foreground">
            This is sample editorial content for demonstration and does not represent published
            research.
          </p>
        )}
      </div>
      {a.related.length > 0 && (
        <section className="bg-muted py-24">
          <div className="container-lux">
            <h2 className="text-4xl">Related reading</h2>
            <div className="mt-10 grid gap-10 md:grid-cols-3">
              {a.related.map((r) => (
                <Link
                  key={r.slug}
                  to="/insights/$slug"
                  params={{ slug: r.slug }}
                  className="group block"
                >
                  <div className="aspect-[4/3] overflow-hidden">
                    <img
                      src={imageSrc(r.image.ref)}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-[1600ms] group-hover:scale-105"
                    />
                  </div>
                  <p className="eyebrow mt-5 text-bronze">{r.category}</p>
                  <h3 className="mt-2 text-2xl group-hover:text-bronze">{r.title}</h3>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </article>
  );
}

/** Re-serialise one parsed block so each block can animate in on its own (as the original paragraphs did). */
function serialize(b: ReturnType<typeof parseMarkdown>[number]): string {
  switch (b.kind) {
    case "h2":
      return `## ${b.text}`;
    case "h3":
      return `### ${b.text}`;
    case "quote":
      return `> ${b.text}`;
    case "ul":
      return b.items.map((i) => `- ${i}`).join("\n");
    case "ol":
      return b.items.map((i, n) => `${n + 1}. ${i}`).join("\n");
    default:
      return b.text;
  }
}
