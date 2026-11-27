/**
 * HTTP smoke test against a running server (dev or preview).
 *   BASE_URL=http://localhost:8080 npm run test:e2e
 * Covers: every public route renders, unknown content 404s, SEO endpoints, the admin
 * guard redirects, protected APIs reject anonymous and cross-site requests.
 * Browser-driven admin workflows are documented in docs/TESTING.md.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

const BASE = (process.env.BASE_URL ?? "http://localhost:8080").replace(/\/$/, "");
const get = (p, init) => fetch(BASE + p, { redirect: "manual", ...init });

const PUBLIC = [
  "/",
  "/about",
  "/what-we-do",
  "/homes",
  "/atelier",
  "/workplace",
  "/projects",
  "/projects?category=Luxury",
  "/projects/travertine-house",
  "/materials",
  "/insights",
  "/insights/lighting-layers",
  "/contact",
  "/privacy",
  "/terms",
];

for (const path of PUBLIC) {
  test(`public page ${path} renders server-side`, async () => {
    const r = await get(path);
    assert.equal(r.status, 200);
    const html = await r.text();
    assert.match(html, /<link rel="canonical"/);
    assert.match(html, /VYORA/);
    assert.doesNotMatch(html, /didn.t load|VYERR:/);
  });
}

test("unknown project and article return 404", async () => {
  assert.equal((await get("/projects/does-not-exist")).status, 404);
  assert.equal((await get("/insights/does-not-exist")).status, 404);
});

test("homepage carries Organization structured data and Open Graph tags", async () => {
  const html = await (await get("/")).text();
  assert.match(html, /application\/ld\+json/);
  assert.match(html, /"@type":"Organization"/);
  assert.match(html, /property="og:image"/);
});

test("sitemap and robots", async () => {
  const s = await get("/sitemap.xml");
  assert.equal(s.status, 200);
  assert.match(await s.text(), /<loc>.*\/projects\/travertine-house<\/loc>/);
  const r = await (await get("/robots.txt")).text();
  assert.match(r, /Disallow: \/admin/);
  assert.match(r, /Sitemap: https?:\/\//);
});

test("health endpoint reports the database", async () => {
  const r = await get("/api/health");
  assert.equal(r.status, 200);
  assert.equal((await r.json()).database, "ok");
});

test("admin pages redirect anonymous visitors to sign-in", async () => {
  const r = await get("/admin/leads");
  assert.ok([302, 307].includes(r.status));
  assert.match(r.headers.get("location") ?? "", /\/admin\/login/);
  assert.equal((await get("/admin/login")).status, 200);
});

const fnId = (file, name) =>
  Buffer.from(
    JSON.stringify({
      file: `/src/functions/${file}?tss-serverfn-split`,
      export: `${name}_createServerFn_handler`,
    }),
  ).toString("base64url");

test("protected server functions reject anonymous and cross-site calls (dev build ids)", async (t) => {
  const url = `/_serverFn/${fnId("admin-ops.ts", "adminUsers")}`;
  const cross = await get(url, { headers: { origin: "https://evil.example" } });
  assert.equal(cross.status, 403, "cross-site call must be blocked by CSRF middleware");
  const anon = await get(url, { headers: { origin: BASE, "x-tsr-serverFn": "true" } });
  if (anon.status === 404) return t.skip("server-function ids differ in production builds");
  assert.equal(anon.status, 401);
  assert.match(await anon.text(), /UNAUTHENTICATED/);
});

test("media upload endpoint enforces origin and authentication", async () => {
  assert.equal((await get("/api/admin/media", { method: "POST" })).status, 403);
  assert.equal(
    (await get("/api/admin/media", { method: "POST", headers: { origin: BASE } })).status,
    401,
  );
});

test("media route does not leak arbitrary paths", async () => {
  assert.equal((await get("/media/..%2F..%2Fpackage.json")).status, 404);
  assert.equal((await get("/media/00000000-0000-0000-0000-000000000000")).status, 404);
});
