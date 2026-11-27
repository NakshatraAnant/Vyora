import { Markdown } from "./Markdown";

export function LegalPage({ title, body }: { title: string; body: string }) {
  return (
    <section className="container-lux max-w-3xl pb-28 pt-40">
      <p className="eyebrow text-bronze">Legal</p>
      <h1 className="mt-6 text-5xl md:text-6xl">{title}</h1>
      <Markdown source={body} className="mt-10 space-y-5 leading-relaxed text-muted-foreground" />
    </section>
  );
}
