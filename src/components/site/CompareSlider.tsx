import { useId, useState } from "react";
import { Img } from "./Img";

/**
 * Two images of the same view with a movable divider. The control is a real range input, so it
 * works with touch, mouse, keyboard and screen readers.
 */
export function CompareSlider({
  before,
  after,
  beforeLabel,
  afterLabel,
  caption,
  sizes = "(min-width: 90rem) 82rem, 100vw",
  className = "aspect-[3/2]",
}: {
  before: { src: string; alt: string };
  after: { src: string; alt: string };
  beforeLabel: string;
  afterLabel: string;
  caption?: string | undefined;
  sizes?: string;
  className?: string;
}) {
  const [pos, setPos] = useState(50);
  const id = useId();
  return (
    <figure>
      <div className={`relative select-none overflow-hidden bg-muted ${className}`}>
        <Img
          src={after.src}
          alt={after.alt}
          sizes={sizes}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <Img
          src={before.src}
          alt={before.alt}
          sizes={sizes}
          style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <span className="absolute bottom-4 left-4 bg-ink/80 px-3 py-1.5 text-xs text-ivory">
          {beforeLabel}
        </span>
        <span className="absolute bottom-4 right-4 bg-ink/80 px-3 py-1.5 text-xs text-ivory">
          {afterLabel}
        </span>
        <label htmlFor={id} className="sr-only">
          Compare {beforeLabel} with {afterLabel}
        </label>
        <input
          id={id}
          type="range"
          min={0}
          max={100}
          value={pos}
          onChange={(e) => setPos(Number(e.target.value))}
          aria-valuetext={`${pos}% ${beforeLabel}`}
          className="peer absolute inset-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0"
        />
        <div
          aria-hidden
          style={{ left: `${pos}%` }}
          className="pointer-events-none absolute inset-y-0 w-px -translate-x-1/2 bg-ivory peer-focus-visible:[&>span]:outline-2 peer-focus-visible:[&>span]:outline-offset-2 peer-focus-visible:[&>span]:outline-ivory"
        >
          <span className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-ivory text-ink">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor">
              <path d="M9 7l-5 5 5 5M15 7l5 5-5 5" strokeWidth="1.5" />
            </svg>
          </span>
        </div>
      </div>
      {caption && <figcaption className="mt-3 text-sm text-muted-foreground">{caption}</figcaption>}
    </figure>
  );
}
