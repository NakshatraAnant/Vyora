/**
 * Browser check of the running site: console errors, failed requests, sideways scrolling,
 * accessibility (axe, WCAG 2 A/AA) and optional screenshots, at desktop, tablet and mobile sizes.
 *
 *   npm run test:site                      # http://localhost:8080
 *   BASE=https://… SHOTS=docs/screenshots npm run test:site -- / /projects
 * Uses the Chrome or Edge already installed (CHANNEL=msedge to pick).
 */
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "playwright-core";

const axeSource = readFileSync(
  createRequire(import.meta.url).resolve("axe-core/axe.min.js"),
  "utf8",
);
const BASE = process.env.BASE ?? "http://localhost:8080";
const SHOTS = process.env.SHOTS;
const FULL = process.env.FULL !== "0";
const ALL = [
  "/",
  "/homes",
  "/atelier",
  "/workplace",
  "/projects",
  "/projects/travertine-house",
  "/projects/linen-residence",
  "/projects/meridian-workplace",
  "/projects/hall-of-light",
  "/projects/onyx-atelier",
  "/what-we-do",
  "/philosophy",
  "/process",
  "/materials",
  "/materials/travertine",
  "/inspiration",
  "/brief",
  "/estimate",
  "/consultation",
  "/contact",
  "/partners",
  "/insights",
  "/about",
  "/faqs",
  "/locations",
  "/locations/interior-design-delhi-ncr",
  "/privacy",
  "/disclosures",
  "/admin/login",
  "/no-such-page",
];
// "home", "projects/x": the leading slash is optional (Git Bash rewrites arguments that have one).
const args = process.argv.slice(2).map((a) => (a === "home" ? "/" : a.replace(/^\/*/, "/")));
const paths = args.length ? args : ALL;
const SIZES = { desktop: [1440, 900], tablet: [820, 1180], mobile: [390, 844] };
const only = process.env.SIZE?.split(",");
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch({
  channel: process.env.CHANNEL ?? "chrome",
  args: ["--disable-gpu", "--disable-extensions", "--disable-background-networking"],
});
const jobs = paths.flatMap((p) =>
  Object.keys(SIZES)
    .filter((s) => !only || only.includes(s))
    .map((s) => [p, s]),
);
const total = jobs.length;
let done = 0;
let bad = 0;
const crashedOnce = new Set();
async function worker() {
  for (let job; (job = jobs.shift());) {
    const [path, size] = job;
    const [width, height] = SIZES[size];
    const ctx = await browser.newContext({
      viewport: { width, height },
      reducedMotion: "reduce",
      hasTouch: size !== "desktop",
      bypassCSP: false,
    });
    const page = await ctx.newPage();
    const problems = [];
    const expect404 = path === "/no-such-page";
    page.on("console", (m) => {
      if (m.type() === "error" && !(expect404 && /404/.test(m.text())))
        problems.push(
          `console: ${m
            .text()
            .replace(/data:[^']+/g, "data:…")
            .slice(0, 300)}`,
        );
    });
    page.on("pageerror", (e) => problems.push(`exception: ${e.message.slice(0, 300)}`));
    try {
      const res = await page.goto(BASE + path, { waitUntil: "load", timeout: 45000 });
      if (res.status() >= 400 && !expect404) problems.push(`HTTP ${res.status()}`);
      await page.waitForTimeout(400);
      // Scroll through so lazy images load, then return to the top.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.8) {
          scrollTo({ top: y, behavior: "instant" });
          await new Promise((r) => setTimeout(r, 40));
        }
        scrollTo({ top: 0, behavior: "instant" });
        // Off-screen lazy images (e.g. further along a carousel) never start, so cap the wait.
        await Promise.race([
          Promise.all(
            [...document.images].filter((i) => !i.complete).map((i) => i.decode().catch(() => {})),
          ),
          new Promise((r) => setTimeout(r, 3000)),
        ]);
      });
      await page.waitForTimeout(700); // let the header finish its colour change
      const wide = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      if (wide > 1) problems.push(`scrolls sideways by ${wide}px`);
      const broken = await page.evaluate(() =>
        [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src),
      );
      if (broken.length) problems.push(`broken images: ${broken.slice(0, 3).join(", ")}`);
      // Evaluated through DevTools, so the page's Content-Security-Policy stays in force.
      await page.evaluate(axeSource);
      const ax = await page.evaluate(() =>
        window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }),
      );
      for (const v of ax.violations)
        problems.push(
          `a11y ${v.impact} ${v.id} ×${v.nodes.length}: ${v.nodes
            .slice(0, 2)
            .map((n) => `${n.target.join(" ")} ${(n.any[0]?.message ?? "").slice(0, 150)}`)
            .join(" | ")}`,
        );
      if (SHOTS)
        await page.screenshot({
          path: `${SHOTS}/${(path.replace(/^\/|\/$/g, "") || "home").replace(/\W+/g, "-")}-${size}.jpg`,
          type: "jpeg",
          quality: 72,
          fullPage: FULL,
        });
    } catch (e) {
      // A tab can die when the machine runs out of memory. Try once more; twice is a real problem.
      if (/crashed/.test(e.message) && !crashedOnce.has(job.join())) {
        crashedOnce.add(job.join());
        jobs.push(job);
        console.log(`~ ${path} (${size}) tab crashed, trying again`);
        await ctx.close().catch(() => {});
        continue;
      }
      problems.push(`check failed: ${e.message.slice(0, 200)}`);
    }
    if (problems.length) {
      bad++;
      console.log(
        `✗ ${path} (${size})\n${[...new Set(problems)].map((p) => `    ${p}`).join("\n")}`,
      );
    }
    done++;
    if (process.env.PROGRESS) console.log(`· ${done}/${total} ${path} (${size})`);
    await ctx.close();
  }
}
await Promise.all(Array.from({ length: Number(process.env.JOBS ?? 2) }, worker));
await browser.close();

console.log(`${total - bad}/${total} page views clean`);
process.exit(bad ? 1 : 0);
