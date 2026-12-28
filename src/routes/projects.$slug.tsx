import { createFileRoute, notFound } from "@tanstack/react-router";
import { getProjectDetail } from "@/functions/public";
import { breadcrumbJsonLd, seoHead, siteUrlFrom } from "@/lib/seo";
import { NotFound } from "@/components/site/NotFound";
import { NATURE_LABEL, ProjectView } from "@/components/site/ProjectView";
import { PageError } from "@/components/site/States";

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
          // A concept has no real place, so only actual work says where it is.
          ...(p.nature !== "concept" && p.location ? { contentLocation: p.location } : {}),
        },
        breadcrumbJsonLd(base, [
          { name: "Projects", path: "/projects" },
          { name: p.title, path: `/projects/${params.slug}` },
        ]),
      ],
    });
  },
  notFoundComponent: () => (
    <NotFound title="We can't find that project." to="/projects" label="Back to projects" />
  ),
  errorComponent: PageError,
  component: Project,
});

function Project() {
  return <ProjectView project={Route.useLoaderData().project} />;
}
