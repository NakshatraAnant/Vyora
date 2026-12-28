import { createFileRoute } from "@tanstack/react-router";
import { getProcessData } from "@/functions/public";
import { imageSrc } from "@/lib/media";
import { seoHead } from "@/lib/seo";
import { CtaBand } from "@/components/site/CtaBand";
import { PageHero } from "@/components/site/PageHero";
import { TextLink } from "@/components/site/Primitives";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/process")({
  loader: () => getProcessData(),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.["page.process"].seoTitle ?? "Process",
      description: loaderData?.["page.process"].seoDescription ?? "",
      path: "/process",
      matches,
      image: loaderData?.["page.process"].heroImage,
    }),
  errorComponent: PageError,
  component: Process,
});

function Process() {
  const d = Route.useLoaderData();
  const c = d["page.process"];
  const list = (title: string, items: { title: string; body: string }[]) => (
    <div>
      <h2 className="text-4xl md:text-5xl">{title}</h2>
      <dl className="mt-8 space-y-7">
        {items.map((x) => (
          <div key={x.title}>
            <dt className="font-serif text-2xl">{x.title}</dt>
            <dd className="mt-1 max-w-md leading-relaxed text-ivory/75">{x.body}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
  return (
    <>
      <PageHero
        title={
          <>
            {c.heroTitle1}
            <br />
            <em>{c.heroTitle2}</em>
          </>
        }
        intro={c.heroIntro}
        image={imageSrc(c.heroImage, "materials")}
        alt={c.heroAlt}
      />
      <section className="container-lux py-20 md:py-32" aria-label="Stages">
        <ol>
          {d["section.process"].items.map((p) => (
            <li
              key={p.n}
              className="grid gap-2 border-t border-border py-9 md:grid-cols-12 md:items-baseline md:py-12"
            >
              <span className="text-bronze md:col-span-1">{p.n}</span>
              <h2 className="text-4xl md:col-span-5 md:text-6xl">{p.title}</h2>
              <p className="max-w-lg text-lg leading-relaxed text-muted-foreground md:col-span-6">
                {p.body}
              </p>
            </li>
          ))}
        </ol>
      </section>
      <section className="bg-ink py-20 text-ivory md:py-32">
        <div className="container-lux grid gap-16 md:grid-cols-2">
          {list("What we need from you", c.clientSide)}
          {list("What you receive", c.promises)}
        </div>
        <div className="container-lux mt-14">
          <TextLink to="/faqs">Common questions</TextLink>
        </div>
      </section>
      <CtaBand />
    </>
  );
}
