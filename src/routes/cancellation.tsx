import { createFileRoute } from "@tanstack/react-router";
import { getLegalPage } from "@/functions/public";
import { seoHead } from "@/lib/seo";
import { LegalPage } from "@/components/site/LegalPage";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/cancellation")({
  loader: () => getLegalPage({ data: { page: "page.cancellation" } }),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.seoTitle ?? "Cancellation and refunds",
      description: loaderData?.seoDescription ?? "",
      path: "/cancellation",
      matches,
      noindex: !loaderData?.approved,
    }),
  errorComponent: PageError,
  component: Page,
});

function Page() {
  const d = Route.useLoaderData();
  return <LegalPage title="Cancellation and refunds" body={d.body} approved={d.approved} />;
}
