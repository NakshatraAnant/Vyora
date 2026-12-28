import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { adminPreviewLanding, adminPreviewProject } from "@/functions/admin-content";
import { getAdminSession } from "@/functions/auth";
import { LandingViewPage } from "@/components/site/LandingViewPage";
import { NotFound } from "@/components/site/NotFound";
import { ProjectView } from "@/components/site/ProjectView";
import { PageError } from "@/components/site/States";

/** The public page for a saved draft, visible only to signed-in editors. */
export const Route = createFileRoute("/admin_/preview/$type/$id")({
  beforeLoad: async ({ location }) => {
    if (!(await getAdminSession()))
      throw redirect({ to: "/admin/login", search: { redirect: location.href } });
  },
  loader: async ({ params }) => {
    const data = { id: params.id };
    if (params.type === "project")
      return { type: "project" as const, project: await adminPreviewProject({ data }) };
    if (params.type === "landing")
      return { type: "landing" as const, page: await adminPreviewLanding({ data }) };
    throw notFound();
  },
  head: () => ({
    meta: [{ title: "Preview — VYORA" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  errorComponent: PageError,
  notFoundComponent: () => <NotFound title="Nothing to preview." to="/" label="Home" />,
  component: Preview,
});

function Preview() {
  const d = Route.useLoaderData();
  return (
    <>
      <p className="sticky top-0 z-50 bg-bronze px-4 py-2 text-center text-sm text-white">
        Preview of the saved version. Visitors see it only once it is published.
      </p>
      {d.type === "project" ? (
        <ProjectView project={d.project} />
      ) : (
        <LandingViewPage page={d.page} />
      )}
    </>
  );
}
