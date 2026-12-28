import { createFileRoute, Link } from "@tanstack/react-router";
import { getLocations } from "@/functions/public";
import { imageSrc } from "@/lib/media";
import { seoHead } from "@/lib/seo";
import { PageIntro } from "@/components/site/PageHero";
import { RevealImage } from "@/components/site/Reveal";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/locations/")({
  loader: () => getLocations(),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.page.seoTitle ?? "Where we work",
      description: loaderData?.page.seoDescription ?? "",
      path: "/locations",
      matches,
    }),
  errorComponent: PageError,
  component: Locations,
});

function Locations() {
  const { page, items } = Route.useLoaderData();
  return (
    <>
      <PageIntro title={page.title} intro={page.intro} />
      <ul className="container-lux grid gap-x-8 gap-y-14 pb-28 md:grid-cols-2">
        {items.map((l, i) => (
          <li key={l.slug} className={i % 2 ? "md:mt-20" : ""}>
            <Link to="/locations/$slug" params={{ slug: l.slug }} className="group block">
              <RevealImage src={imageSrc(l.image.ref)} alt="" className="aspect-[3/2]" />
              <h2 className="mt-5 text-3xl group-hover:text-bronze md:text-4xl">
                {l.title} {l.titleAccent}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">{l.city}</p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
