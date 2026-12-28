import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { Img } from "./Img";

/** Full-screen gallery. A native modal dialog keeps focus inside and returns it on close. */
export function Lightbox({
  images,
  index,
  onClose,
  onIndex,
  note = "Concept visualisation",
}: {
  images: { src: string; alt: string }[];
  index: number | null;
  onClose: () => void;
  onIndex: (i: number) => void;
  /** Shown beside the counter; pass "" for photographs of completed work. */
  note?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const touchX = useRef<number | null>(null);
  const n = images.length;
  const cur = index === null ? undefined : images[index];
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (cur && !d.open) {
      d.showModal();
      document.documentElement.style.overflow = "hidden";
    }
    if (!cur && d.open) d.close();
    if (!cur) document.documentElement.style.overflow = "";
  }, [cur]);
  useEffect(() => () => void (document.documentElement.style.overflow = ""), []);
  const go = (by: number) => index !== null && onIndex((index + by + n) % n);
  const btn =
    "absolute flex h-12 w-12 items-center justify-center rounded-full bg-ink/60 text-ivory hover:bg-ivory hover:text-ink";
  return (
    <dialog
      ref={ref}
      aria-label="Image gallery"
      onClose={onClose}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(1);
        if (e.key === "ArrowLeft") go(-1);
      }}
      onTouchStart={(e) => (touchX.current = e.touches[0]?.clientX ?? null)}
      onTouchEnd={(e) => {
        const dx = (e.changedTouches[0]?.clientX ?? 0) - (touchX.current ?? 0);
        if (touchX.current !== null && Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        touchX.current = null;
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-ink p-0 text-ivory backdrop:bg-ink"
    >
      {cur && index !== null && (
        <>
          <Img
            key={cur.src}
            src={cur.src}
            alt={cur.alt}
            priority
            className="h-full w-full object-contain px-0 py-16 md:px-20"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close gallery"
            className={`${btn} right-3 top-2`}
          >
            <X className="h-6 w-6" />
          </button>
          {n > 1 && (
            <>
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label="Previous image"
                className={`${btn} left-3 top-1/2 -translate-y-1/2`}
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={() => go(1)}
                aria-label="Next image"
                className={`${btn} right-3 top-1/2 -translate-y-1/2`}
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </>
          )}
          <p
            aria-live="polite"
            className="absolute inset-x-0 bottom-5 px-4 text-center text-sm text-ivory/80"
          >
            {cur.alt} ({index + 1} of {n}){note && ` · ${note}`}
          </p>
        </>
      )}
    </dialog>
  );
}
