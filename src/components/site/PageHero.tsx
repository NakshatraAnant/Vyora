import { motion, useScroll, useTransform } from "framer-motion";
import { useRef, type ReactNode } from "react";

export function PageHero({
  eyebrow,
  title,
  intro,
  image,
  alt,
  tall = false,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  intro?: ReactNode;
  image: string;
  alt: string;
  tall?: boolean;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["0%", "18%"]);
  return (
    <section
      ref={ref}
      className={`relative flex items-end overflow-hidden bg-ink text-ivory ${tall ? "min-h-svh" : "min-h-[78svh]"}`}
    >
      <motion.img
        src={image}
        alt={alt}
        style={{ y }}
        fetchPriority="high"
        initial={{ scale: 1.12 }}
        animate={{ scale: 1 }}
        transition={{ duration: 2.2, ease: [0.22, 1, 0.36, 1] }}
        className="absolute inset-0 h-[115%] w-full object-cover"
      />
      <div className="scrim absolute inset-0" aria-hidden />
      <div className="container-lux relative pb-16 pt-40 md:pb-24">
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.3 }}
          className="eyebrow flex items-center gap-3 text-stone"
        >
          <span className="h-px w-8 bg-current" aria-hidden />
          {eyebrow}
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.2, delay: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="mt-6 max-w-5xl text-5xl leading-[0.98] md:text-7xl lg:text-8xl"
        >
          {title}
        </motion.h1>
        {intro && (
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, delay: 0.7 }}
            className="mt-8 max-w-xl text-base leading-relaxed text-ivory/80 md:text-lg"
          >
            {intro}
          </motion.p>
        )}
        {children}
      </div>
    </section>
  );
}
