import { createFileRoute } from "@tanstack/react-router";
import { getLegalPage } from "@/functions/public";
import { seoHead } from "@/lib/seo";
import { LegalPage } from "@/components/site/LegalPage";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/privacy")({
  loader: () => getLegalPage({ data: { page: "page.privacy" } }),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.seoTitle ?? "Privacy Policy",
      description: loaderData?.seoDescription ?? "",
      path: "/privacy",
      matches,
      noindex: !loaderData?.approved,
    }),
  errorComponent: PageError,
  component: Page,
});

function Page() {
  const d = Route.useLoaderData();
  return <LegalPage title="Privacy Policy" body={d.body} approved={d.approved} />;
}
