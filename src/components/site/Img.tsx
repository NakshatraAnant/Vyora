import type { ImgHTMLAttributes } from "react";
import { responsive } from "@/assets/variants";

/** <img> that serves the right WebP size for bundled images. `sizes` = its rendered width. */
export function Img({
  src,
  alt,
  sizes = "100vw",
  priority = false,
  ...rest
}: Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "alt" | "srcSet" | "loading"> & {
  src: string;
  alt: string;
  priority?: boolean;
}) {
  return (
    <img
      sizes={sizes}
      {...responsive(src)}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
      {...rest}
    />
  );
}
