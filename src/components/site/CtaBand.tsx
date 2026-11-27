import { img } from "@/assets/images";
import { Reveal } from "./Reveal";
import { CtaLink } from "./Primitives";
import { useSiteShell } from "./shell";

export function CtaBand({
  title,
  text,
  image = img.courtyard,
  cta,
}: {
  title?: string;
  text?: string;
  image?: string;
  cta?: string;
}) {
  // Defaults are admin-managed ("Call-to-action band" in Website → Shared sections).
  const d = useSiteShell()["section.cta"];
  return (
    <section className="relative overflow-hidden bg-ink text-ivory">
      <img
        src={image}
        alt=""
        loading="lazy"
        className="absolute inset-0 h-full w-full object-cover opacity-55"
      />
      <div
        className="absolute inset-0 bg-linear-to-t from-ink via-ink/40 to-transparent"
        aria-hidden
      />
      <div className="container-lux relative py-32 md:py-48">
        <Reveal className="max-w-3xl">
          <h2 className="text-5xl leading-[1] md:text-7xl">{title ?? d.title}</h2>
          <p className="mt-6 text-lg text-ivory/75">{text ?? d.text}</p>
          <CtaLink to="/contact" variant="light" className="mt-10">
            {cta ?? d.cta}
          </CtaLink>
        </Reveal>
      </div>
    </section>
  );
}
