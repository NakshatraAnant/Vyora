import { createFileRoute } from "@tanstack/react-router";
import { getAtelierPage } from "@/functions/public";
import { imageSrc } from "@/lib/media";
import { breadcrumbJsonLd, seoHead, siteUrlFrom } from "@/lib/seo";
import { PageHero } from "@/components/site/PageHero";
import { Reveal, RevealImage } from "@/components/site/Reveal";
import { CtaLink } from "@/components/site/Primitives";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/atelier")({
  loader: () => getAtelierPage(),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.seoTitle ?? "VYORA Atelier",
      description: loaderData?.seoDescription ?? "",
      path: "/atelier",
      matches,
      image: loaderData?.heroImage,
      jsonLd: breadcrumbJsonLd(siteUrlFrom(matches), [
        { name: "Home", path: "/" },
        { name: "VYORA Atelier", path: "/atelier" },
      ]),
    }),
  errorComponent: PageError,
  component: Atelier,
});

function Atelier() {
  const c = Route.useLoaderData();
  return (
    <div className="dark bg-background text-foreground">
      <PageHero
        tall
        eyebrow={c.heroEyebrow}
        title={
          <>
            {c.heroTitle1}
            <br />
            <em>{c.heroTitle2}</em>
          </>
        }
        intro={c.heroIntro}
        image={imageSrc(c.heroImage, "atelier")}
        alt={c.heroAlt}
      />
      <section className="container-lux py-32 text-center md:py-48">
        <Reveal className="mx-auto max-w-3xl">
          <p className="eyebrow text-bronze">A tailored experience</p>
          <p className="mt-10 font-serif text-3xl italic leading-snug md:text-5xl">{c.quote}</p>
          <p className="mt-8 text-sm text-muted-foreground">The Atelier approach</p>
        </Reveal>
      </section>
      {c.chapters.map((ch, i) => (
        <section
          key={`${i}-${ch.title}`}
          className="container-lux grid items-center gap-10 py-20 md:grid-cols-12 md:py-28"
        >
          <div className={`md:col-span-7 ${i % 2 ? "md:order-2 md:col-start-6" : ""}`}>
            <RevealImage
              src={imageSrc(ch.image)}
              alt={ch.title}
              className={i % 2 ? "aspect-[4/5] md:ml-auto md:w-4/5" : "aspect-[16/11]"}
            />
          </div>
          <Reveal
            className={`md:col-span-4 ${i % 2 ? "md:order-1 md:col-start-1" : "md:col-start-9"}`}
          >
            <p className="font-serif text-7xl text-bronze/70">{ch.numeral}</p>
            <h2 className="mt-4 text-4xl lg:text-5xl">{ch.title}</h2>
            <p className="mt-5 leading-relaxed text-muted-foreground">{ch.body}</p>
          </Reveal>
        </section>
      ))}
      <section className="border-t border-border py-32 md:py-44">
        <Reveal className="container-lux max-w-3xl text-center">
          <h2 className="text-5xl md:text-7xl">{c.appointmentTitle}</h2>
          <p className="mx-auto mt-6 max-w-md text-muted-foreground">{c.appointmentBody}</p>
          <CtaLink to="/consultation" variant="light" className="mt-10">
            Request a consultation
          </CtaLink>
        </Reveal>
      </section>
    </div>
  );
}
