import { createFileRoute } from "@tanstack/react-router";
import { getFaqData } from "@/functions/public";
import { seoHead } from "@/lib/seo";
import { PageIntro } from "@/components/site/PageHero";
import { CtaLink } from "@/components/site/Primitives";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/faqs")({
  loader: () => getFaqData(),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.seoTitle ?? "Questions",
      description: loaderData?.seoDescription ?? "",
      path: "/faqs",
      matches,
      jsonLd: faqJsonLd(loaderData?.items ?? []),
    }),
  errorComponent: PageError,
  component: Faqs,
});

const faqJsonLd = (items: { question: string; answer: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: items.map((i) => ({
    "@type": "Question",
    name: i.question,
    acceptedAnswer: { "@type": "Answer", text: i.answer },
  })),
});

function Faqs() {
  const c = Route.useLoaderData();
  const topics = [...new Set(c.items.map((i) => i.topic))];
  return (
    <>
      <PageIntro title={c.title} intro={c.intro} />
      <div className="container-lux space-y-16 pb-28">
        {topics.map((t) => (
          <section key={t} className="grid gap-6 lg:grid-cols-12">
            <h2 className="text-3xl lg:col-span-4">{t}</h2>
            <div className="border-t border-border lg:col-span-8">
              {c.items
                .filter((i) => i.topic === t)
                .map((i) => (
                  <details key={i.question} className="group border-b border-border">
                    <summary className="flex cursor-pointer list-none items-baseline justify-between gap-6 py-5 text-lg hover:text-bronze [&::-webkit-details-marker]:hidden">
                      {i.question}
                      <span aria-hidden className="text-xl group-open:rotate-45">
                        +
                      </span>
                    </summary>
                    <p className="max-w-2xl pb-7 leading-relaxed text-muted-foreground">
                      {i.answer}
                    </p>
                  </details>
                ))}
            </div>
          </section>
        ))}
        <CtaLink to="/contact">Ask something else</CtaLink>
      </div>
    </>
  );
}
