import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect } from "react";

export function Lightbox({
  images,
  index,
  onClose,
  onIndex,
}: {
  images: { src: string; alt: string }[];
  index: number | null;
  onClose: () => void;
  onIndex: (i: number) => void;
}) {
  const n = images.length;
  useEffect(() => {
    if (index === null) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onIndex((index + 1) % n);
      if (e.key === "ArrowLeft") onIndex((index - 1 + n) % n);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [index, n, onClose, onIndex]);
  const cur = index === null ? undefined : images[index];
  return (
    <AnimatePresence>
      {cur && index !== null && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Image gallery"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/95 p-4 text-ivory md:p-16"
        >
          <motion.img
            key={cur.src}
            src={cur.src}
            alt={cur.alt}
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
            className="max-h-full max-w-full object-contain"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close gallery"
            className="absolute right-5 top-5"
          >
            <X className="h-7 w-7" />
          </button>
          <button
            type="button"
            onClick={() => onIndex((index - 1 + n) % n)}
            aria-label="Previous image"
            className="absolute left-3 top-1/2 -translate-y-1/2 p-2"
          >
            <ChevronLeft className="h-8 w-8" />
          </button>
          <button
            type="button"
            onClick={() => onIndex((index + 1) % n)}
            aria-label="Next image"
            className="absolute right-3 top-1/2 -translate-y-1/2 p-2"
          >
            <ChevronRight className="h-8 w-8" />
          </button>
          <p className="eyebrow absolute bottom-6 left-1/2 -translate-x-1/2 text-ivory/60">
            {index + 1} / {n} · Concept Visualisation
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
