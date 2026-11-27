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
    }),
  errorComponent: PageError,
  component: Page,
});

function Page() {
  return <LegalPage title="Privacy Policy" body={Route.useLoaderData().body} />;
}
