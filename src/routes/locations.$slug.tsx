import { createFileRoute, notFound } from "@tanstack/react-router";
import { getLocation } from "@/functions/public";
import { breadcrumbJsonLd, seoHead, siteUrlFrom } from "@/lib/seo";
import { LandingViewPage } from "@/components/site/LandingViewPage";
import { NotFound } from "@/components/site/NotFound";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/locations/$slug")({
  loader: async ({ params }) => {
    const page = await getLocation({ data: { slug: params.slug } });
    if (!page) throw notFound();
    return { page };
  },
  head: ({ loaderData, matches, params }) => {
    const p = loaderData?.page;
    if (!p)
      return { meta: [{ title: "Location — VYORA" }, { name: "robots", content: "noindex" }] };
    const base = siteUrlFrom(matches);
    const path = `/locations/${params.slug}`;
    const name = `${p.title} ${p.titleAccent}`.trim().replace(/\.$/, "");
    return seoHead({
      title: p.seoTitle || name,
      description: p.seoDescription || p.intro,
      path,
      matches,
      image: p.image.ref,
      jsonLd: [
        // Service + area only. LocalBusiness needs a verified address, which does not exist yet.
        {
          "@context": "https://schema.org",
          "@type": "Service",
          name,
          description: p.seoDescription || p.intro,
          areaServed: p.city,
          provider: { "@type": "Organization", name: "VYORA", url: base || undefined },
        },
        breadcrumbJsonLd(base, [
          { name: "Where we work", path: "/locations" },
          { name, path },
        ]),
      ],
    });
  },
  notFoundComponent: () => (
    <NotFound title="We can't find that page." to="/locations" label="Where we work" />
  ),
  errorComponent: PageError,
  component: Location,
});

function Location() {
  return <LandingViewPage page={Route.useLoaderData().page} />;
}
