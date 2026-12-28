import { motion, type HTMLMotionProps } from "framer-motion";
import { responsive } from "@/assets/variants";
import { DURATION, EASE } from "@/lib/motion";

type Props = HTMLMotionProps<"div"> & { delay?: number; y?: number };

/**
 * Lifts content into place once. It moves but never hides, so nothing depends on script or
 * scroll position to be readable. Reduced motion is handled by MotionConfig in __root.
 */
export function Reveal({ delay = 0, y = 20, children, ...rest }: Props) {
  return (
    <motion.div
      initial={{ y }}
      whileInView={{ y: 0 }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={{ duration: DURATION.base, ease: EASE, delay }}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

/** Image that settles into its frame, with a slow hover zoom. `sizes` = its rendered width. */
export function RevealImage({
  src,
  alt,
  className = "",
  imgClassName = "",
  sizes = "(min-width: 64rem) 50vw, 100vw",
  priority = false,
}: {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  sizes?: string;
  priority?: boolean;
}) {
  return (
    <div className={`group overflow-hidden bg-foreground/5 ${className}`}>
      <motion.img
        sizes={sizes}
        {...responsive(src)}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        initial={{ scale: 1.08 }}
        whileInView={{ scale: 1 }}
        viewport={{ once: true, margin: "0px 0px -5% 0px" }}
        transition={{ duration: DURATION.slow, ease: EASE }}
        className={`h-full w-full object-cover ${imgClassName}`}
      />
    </div>
  );
}
