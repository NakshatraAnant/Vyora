import { createFileRoute } from "@tanstack/react-router";
import { getLegalPage } from "@/functions/public";
import { seoHead } from "@/lib/seo";
import { LegalPage } from "@/components/site/LegalPage";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/service-scope")({
  loader: () => getLegalPage({ data: { page: "page.service-scope" } }),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.seoTitle ?? "Service scope",
      description: loaderData?.seoDescription ?? "",
      path: "/service-scope",
      matches,
      noindex: !loaderData?.approved,
    }),
  errorComponent: PageError,
  component: Page,
});

function Page() {
  const d = Route.useLoaderData();
  return <LegalPage title="Service scope" body={d.body} approved={d.approved} />;
}
