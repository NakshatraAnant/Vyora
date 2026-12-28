import { createFileRoute } from "@tanstack/react-router";
import { getPhilosophyData } from "@/functions/public";
import { imageSrc } from "@/lib/media";
import { seoHead } from "@/lib/seo";
import { CtaBand } from "@/components/site/CtaBand";
import { PageHero } from "@/components/site/PageHero";
import { Reveal, RevealImage } from "@/components/site/Reveal";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/philosophy")({
  loader: () => getPhilosophyData(),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.["page.philosophy"].seoTitle ?? "Design philosophy",
      description: loaderData?.["page.philosophy"].seoDescription ?? "",
      path: "/philosophy",
      matches,
      image: loaderData?.["page.philosophy"].heroImage,
    }),
  errorComponent: PageError,
  component: Philosophy,
});

function Philosophy() {
  const d = Route.useLoaderData();
  const c = d["page.philosophy"];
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
        image={imageSrc(c.heroImage, "bathroom")}
        alt={c.heroAlt}
      />
      <section className="container-lux py-24 md:py-36">
        <Reveal className="max-w-4xl font-serif text-3xl leading-snug md:text-5xl">
          {c.statement}
        </Reveal>
      </section>
      <div className="container-lux space-y-20 pb-24 md:space-y-32 md:pb-36">
        {c.ideas.map((x, i) => (
          <section key={x.title} className="grid items-end gap-8 md:grid-cols-12">
            <RevealImage
              src={imageSrc(x.image)}
              alt=""
              className={
                i % 2
                  ? "aspect-[4/5] md:order-2 md:col-span-5 md:col-start-8"
                  : "aspect-[3/2] md:col-span-8"
              }
            />
            <Reveal className={i % 2 ? "md:col-span-5" : "md:col-span-4"}>
              <h2 className="text-4xl md:text-5xl">{x.title}</h2>
              <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{x.body}</p>
            </Reveal>
          </section>
        ))}
      </div>
      <section className="bg-muted py-24 md:py-32">
        <div className="container-lux">
          <h2 className="max-w-2xl text-4xl md:text-5xl">What we hold ourselves to</h2>
          <dl className="mt-12 columns-1 gap-14 md:columns-2">
            {d["section.philosophy"].items.map((p) => (
              <div key={p.title} className="mb-9 break-inside-avoid border-t border-border pt-5">
                <dt className="font-serif text-2xl">{p.title}</dt>
                <dd className="mt-2 text-muted-foreground">{p.body}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <CtaBand />
    </>
  );
}
