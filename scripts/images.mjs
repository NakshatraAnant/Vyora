/**
 * Regenerates derived imagery from the master JPEGs in src/assets/img:
 *   r/<key>-<width>.webp   responsive variants used by <SiteImage>
 *   <material>.jpg         macro crops for the materials library
 *   line-<key>.jpg         line drawings traced from the concept visualisations
 * sharp is not a project dependency (it is only needed here):
 *   SHARP=/path/to/node_modules/sharp/dist/index.mjs node scripts/images.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const { default: sharp } = await import(
  process.env.SHARP ? pathToFileURL(process.env.SHARP).href : "sharp"
);
sharp.concurrency(3);
const dir = path.resolve("src/assets/img");
const out = path.join(dir, "r");
fs.mkdirSync(out, { recursive: true });

// [source, left, top, width, height, output]
const CROPS = [
  ["bathroom", 300, 420, 520, 520, "travertine"],
  ["facade", 420, 620, 260, 420, "limestone"],
  ["kitchen", 1010, 600, 220, 240, "slate"],
  ["furniture", 480, 800, 270, 270, "leather"],
  ["living", 290, 690, 220, 200, "boucle"],
  ["lighting", 430, 480, 340, 400, "alabaster"],
  ["living", 1350, 390, 180, 260, "walnut"],
  ["bedroom", 780, 200, 200, 420, "linen"],
  ["courtyard", 860, 560, 160, 300, "jaali"],
];
for (const [src, left, top, width, height, name] of CROPS)
  await sharp(`${dir}/${src}.jpg`)
    .extract({ left, top, width, height })
    .resize(900, 1125, { fit: "cover", kernel: "lanczos3" })
    .jpeg({ quality: 84 })
    .toFile(`${dir}/${name}.jpg`);

/** Colour-dodge pencil method: keeps true geometry from the visualisation. */
async function lineDrawing(name) {
  const base = () => sharp(`${dir}/${name}.jpg`).greyscale().median(3);
  const { data: a, info } = await base().raw().toBuffer({ resolveWithObject: true });
  const b = await base().negate().blur(5).raw().toBuffer();
  const px = Buffer.alloc(a.length * 3);
  const ink = [58, 52, 46];
  const paper = [243, 239, 230];
  for (let i = 0; i < a.length; i++) {
    const t = Math.pow(Math.min(1, a[i] / (256 - b[i])), 3.2);
    for (let c = 0; c < 3; c++) px[i * 3 + c] = ink[c] + (paper[c] - ink[c]) * t;
  }
  await sharp(px, { raw: { width: info.width, height: info.height, channels: 3 } })
    .jpeg({ quality: 80 })
    .toFile(`${dir}/line-${name}.jpg`);
}
for (const n of ["living", "kitchen", "hero-villa", "workplace"]) await lineDrawing(n);

let total = 0;
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".jpg"))) {
  const { width } = await sharp(`${dir}/${f}`).metadata();
  for (const w of [480, 960, 1536].filter((w) => w <= width || (w === 1536 && width > 1000))) {
    const file = `${out}/${f.replace(".jpg", "")}-${Math.min(w, width)}.webp`;
    const r = await sharp(`${dir}/${f}`)
      .resize(Math.min(w, width))
      .webp({ quality: w > 1000 ? 80 : 76, effort: 4 })
      .toFile(file);
    total += r.size;
  }
}
console.log(`responsive variants: ${(total / 1024).toFixed(0)} KB`);
