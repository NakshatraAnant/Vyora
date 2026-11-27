import { img, type ImgKey } from "@/assets/images";

/**
 * Image references used across content:
 *   "living"            → bundled frontend asset (src/assets/img), served by Vite with hashed URLs
 *   "media:<uuid>"      → uploaded file, served from /media/<uuid>
 */
export type ImageRef = string;

export const isBundledKey = (ref: string): ref is ImgKey =>
  Object.prototype.hasOwnProperty.call(img, ref);

export function imageSrc(ref: ImageRef | null | undefined, fallback: ImgKey = "living"): string {
  if (ref && isBundledKey(ref)) return img[ref];
  if (ref && ref.startsWith("media:")) return `/media/${ref.slice(6)}`;
  return img[fallback];
}

export type ImageDto = { ref: ImageRef; alt: string };
