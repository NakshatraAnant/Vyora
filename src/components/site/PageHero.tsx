import { motion, useScroll, useTransform } from "framer-motion";
import { useRef, type ReactNode } from "react";
import { responsive } from "@/assets/variants";
import { DURATION, EASE } from "@/lib/motion";

/** Full-width opening image. The text sits on the image's lower edge. */
export function PageHero({
  eyebrow,
  title,
  intro,
  image,
  alt,
  tall = false,
  children,
}: {
  eyebrow?: string;
  title: ReactNode;
  intro?: ReactNode;
  image: string;
  alt: string;
  tall?: boolean;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["0%", "12%"]);
  return (
    <section
      ref={ref}
      className={`relative flex items-end overflow-hidden bg-ink text-ivory ${tall ? "min-h-svh" : "min-h-[78svh]"}`}
    >
      <motion.img
        sizes="100vw"
        {...responsive(image)}
        alt={alt}
        style={{ y }}
        fetchPriority="high"
        initial={{ scale: 1.06 }}
        animate={{ scale: 1 }}
        transition={{ duration: 1.8, ease: EASE }}
        className="absolute inset-0 h-[112%] w-full object-cover"
      />
      <div className="scrim absolute inset-0" aria-hidden />
      <motion.div
        initial={{ y: 24 }}
        animate={{ y: 0 }}
        transition={{ duration: DURATION.slow, ease: EASE }}
        className="container-lux relative grid gap-x-10 gap-y-8 pb-14 pt-40 md:pb-20 lg:grid-cols-12 lg:items-end"
      >
        <div className="lg:col-span-8">
          {eyebrow && <p className="text-sm text-stone">{eyebrow}</p>}
          <h1 className="mt-4 max-w-5xl text-5xl leading-[0.98] md:text-7xl lg:text-8xl">
            {title}
          </h1>
        </div>
        {(intro || children) && (
          <div className="lg:col-span-4">
            {intro && (
              <p className="max-w-md text-base leading-relaxed text-ivory/85 md:text-lg">{intro}</p>
            )}
            {children}
          </div>
        )}
      </motion.div>
    </section>
  );
}

/** Opening for pages without a hero image. */
export function PageIntro({ title, intro }: { title: string; intro?: string }) {
  return (
    <header className="container-lux grid gap-8 pb-14 pt-40 md:pb-20 lg:grid-cols-12 lg:items-end">
      <h1 className="text-5xl leading-[1] md:text-7xl lg:col-span-8 lg:text-8xl">{title}</h1>
      {intro && (
        <p className="max-w-md text-lg leading-relaxed text-muted-foreground lg:col-span-4">
          {intro}
        </p>
      )}
    </header>
  );
}
