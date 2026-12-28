import { sniffImage } from "./image-sniff";

/** Identify an attachment from its bytes: images we accept, or PDF. */
export function sniffAttachment(b: Uint8Array): { mime: string; ext: string } | null {
  const img = sniffImage(b);
  if (img) return { mime: img.mime, ext: img.ext };
  const isPdf = b.length > 100 && [0x25, 0x50, 0x44, 0x46, 0x2d].every((x, i) => b[i] === x);
  return isPdf ? { mime: "application/pdf", ext: "pdf" } : null;
}
