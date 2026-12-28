import { createFileRoute } from "@tanstack/react-router";
import { getLegalPage } from "@/functions/public";
import { seoHead } from "@/lib/seo";
import { LegalPage } from "@/components/site/LegalPage";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/disclosures")({
  loader: () => getLegalPage({ data: { page: "page.disclosures" } }),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.seoTitle ?? "Business disclosures",
      description: loaderData?.seoDescription ?? "",
      path: "/disclosures",
      matches,
      noindex: !loaderData?.approved,
    }),
  errorComponent: PageError,
  component: Page,
});

function Page() {
  const d = Route.useLoaderData();
  return <LegalPage title="Business disclosures" body={d.body} approved={d.approved} />;
}
