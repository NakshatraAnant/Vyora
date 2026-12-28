import { createFileRoute } from "@tanstack/react-router";
import { getLegalPage } from "@/functions/public";
import { seoHead } from "@/lib/seo";
import { LegalPage } from "@/components/site/LegalPage";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/terms")({
  loader: () => getLegalPage({ data: { page: "page.terms" } }),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.seoTitle ?? "Terms & Conditions",
      description: loaderData?.seoDescription ?? "",
      path: "/terms",
      matches,
      noindex: !loaderData?.approved,
    }),
  errorComponent: PageError,
  component: Page,
});

function Page() {
  const d = Route.useLoaderData();
  return <LegalPage title="Terms & Conditions" body={d.body} approved={d.approved} />;
}
