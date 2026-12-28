import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { getMaterialDetail } from "@/functions/public";
import { imageSrc } from "@/lib/media";
import { breadcrumbJsonLd, seoHead, siteUrlFrom } from "@/lib/seo";
import { NotFound } from "@/components/site/NotFound";
import { CtaLink, TextLink } from "@/components/site/Primitives";
import { RevealImage } from "@/components/site/Reveal";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/materials/$slug")({
  loader: async ({ params }) => {
    const d = await getMaterialDetail({ data: { slug: params.slug } });
    if (!d) throw notFound();
    return d;
  },
  head: ({ loaderData, matches, params }) => {
    const m = loaderData?.material;
    if (!m)
      return { meta: [{ title: "Material — VYORA" }, { name: "robots", content: "noindex" }] };
    return seoHead({
      title: m.name,
      description: m.note,
      path: `/materials/${params.slug}`,
      matches,
      image: m.image.ref,
      jsonLd: breadcrumbJsonLd(siteUrlFrom(matches), [
        { name: "Materials", path: "/materials" },
        { name: m.name, path: `/materials/${params.slug}` },
      ]),
    });
  },
  notFoundComponent: () => (
    <NotFound title="We can't find that material." to="/materials" label="Back to the library" />
  ),
  errorComponent: PageError,
  component: Material,
});

function Material() {
  const { material: m, related, next } = Route.useLoaderData();
  const lists = (
    [
      ["Where it works", m.applications],
      ["What to know", m.properties],
      ["Finishes", m.finishes],
      ["Colours", m.colours],
    ] as const
  ).filter(([, v]) => v.length > 0);
  return (
    <>
      <article className="grid lg:grid-cols-2">
        <RevealImage
          src={imageSrc(m.image.ref)}
          alt={m.image.alt || m.name}
          priority
          className="h-[60svh] lg:sticky lg:top-0 lg:h-svh"
        />
        <div className="px-5 py-14 md:px-14 lg:py-36">
          <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
            <Link to="/materials" className="underline underline-offset-4">
              Materials
            </Link>
            {m.category && (
              <>
                {" / "}
                <Link
                  to="/materials"
                  search={{ category: m.category }}
                  className="underline underline-offset-4"
                >
                  {m.category}
                </Link>
              </>
            )}
          </nav>
          <h1 className="mt-5 text-5xl md:text-7xl">{m.name}</h1>
          <p className="mt-3 text-bronze">{m.origin}</p>
          <p className="mt-8 max-w-xl font-serif text-2xl leading-snug md:text-3xl">{m.note}</p>
          <div className="mt-12 grid gap-10 sm:grid-cols-2">
            {lists.map(([k, v]) => (
              <section key={k}>
                <h2 className="border-t border-foreground/30 pt-4 text-2xl">{k}</h2>
                <ul className="mt-3 space-y-1.5 text-muted-foreground">
                  {v.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          {m.specifications.length > 0 && (
            <dl className="mt-12 border-t border-border text-sm">
              {m.specifications.map((s) => (
                <div
                  key={s.label}
                  className="flex justify-between gap-6 border-b border-border py-3"
                >
                  <dt className="text-muted-foreground">{s.label}</dt>
                  <dd className="text-right">{s.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {m.relatedProjects.length > 0 && (
            <p className="mt-12">
              Seen in{" "}
              {m.relatedProjects.map((p, i) => (
                <span key={p.slug}>
                  {i > 0 && ", "}
                  <Link
                    to="/projects/$slug"
                    params={{ slug: p.slug }}
                    className="underline decoration-bronze underline-offset-4"
                  >
                    {p.title}
                  </Link>
                </span>
              ))}
            </p>
          )}
          <p className="mt-10 max-w-md text-sm text-muted-foreground">
            {m.availability === "discontinued"
              ? "We no longer specify this material."
              : "The image is a visualisation. Every slab, board and roll differs, so choose from physical samples. Availability is checked for each project."}
          </p>
          <CtaLink to="/contact" className="mt-8">
            Ask about {m.name.toLowerCase()}
          </CtaLink>
        </div>
      </article>
      {related.length > 0 && (
        <section className="container-lux py-24">
          <h2 className="text-4xl">Close to it</h2>
          <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-8">
            {related.map((r) => (
              <Link
                key={r.slug}
                to="/materials/$slug"
                params={{ slug: r.slug }}
                className="group block"
              >
                <RevealImage
                  src={imageSrc(r.image.ref)}
                  alt={r.image.alt || r.name}
                  sizes="(min-width: 48rem) 30vw, 48vw"
                  className="aspect-[4/5]"
                />
                <h3 className="mt-3 text-2xl group-hover:text-bronze">{r.name}</h3>
              </Link>
            ))}
          </div>
        </section>
      )}
      <div className="container-lux flex justify-between border-t border-border py-8">
        <TextLink to="/materials">All materials</TextLink>
        {next && (
          <Link
            to="/materials/$slug"
            params={{ slug: next.slug }}
            className="link-underline pb-1 text-sm font-medium"
          >
            Next: {next.name}
          </Link>
        )}
      </div>
    </>
  );
}
