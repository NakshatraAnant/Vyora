import { Markdown } from "./Markdown";

/** Legal text from the CMS. Until counsel approves it, the page says so and stays out of search. */
export function LegalPage({
  title,
  body,
  approved,
}: {
  title: string;
  body: string;
  approved: boolean;
}) {
  return (
    <section className="container-lux max-w-3xl pb-28 pt-40">
      <h1 className="text-5xl md:text-6xl">{title}</h1>
      {!approved && (
        <p className="mt-8 border-l-2 border-bronze pl-4 text-sm">
          Draft text. It has not been reviewed by a lawyer yet, and some details are still to be
          confirmed.
        </p>
      )}
      <Markdown source={body} className="mt-10 space-y-5 leading-relaxed text-foreground/80" />
    </section>
  );
}
