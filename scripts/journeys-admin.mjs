/**
 * Staff journey in a real browser: sign in, turn on two-step sign-in, sign in again with a code,
 * work an enquiry, export, edit a project and preview it, then open every admin page and check it
 * for errors, sideways scrolling and accessibility.
 *
 * Use a throwaway Super Admin on a local database, never a real account:
 *   ADMIN_PASSWORD=… npm run admin:create -- --email qa@vyora.test
 *   E2E_ADMIN_EMAIL=qa@vyora.test E2E_ADMIN_PASSWORD=… npm run test:journeys:admin
 */
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "playwright-core";

const BASE = process.env.BASE ?? "http://localhost:8080";
const { E2E_ADMIN_EMAIL: email, E2E_ADMIN_PASSWORD: password, SHOTS, E2E_MFA_FILE } = process.env;
if (!["localhost", "127.0.0.1"].includes(new URL(BASE).hostname) || !email || !password) {
  console.error("Needs a site on this machine, E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD.");
  process.exit(2);
}
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const axe = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

function totp(key, ahead = 0) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = [...key.replace(/[^A-Z2-7]/g, "")]
    .map((c) => A.indexOf(c).toString(2).padStart(5, "0"))
    .join("");
  const secret = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + ahead));
  const h = createHmac("sha1", secret).update(msg).digest();
  const o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0");
}

const browser = await chromium.launch({
  channel: process.env.CHANNEL ?? "chrome",
  args: ["--disable-gpu", "--disable-extensions", "--disable-background-networking"],
});
const ctx = await browser.newContext({
  baseURL: BASE,
  viewport: { width: 1360, height: 900 },
  reducedMotion: "reduce",
  acceptDownloads: true,
});
const p = await ctx.newPage();
p.setDefaultTimeout(15000);
let errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
p.on("dialog", (d) => d.accept());
const button = (name) => p.getByRole("button", { name, exact: true });
const open = async (u) => {
  await p.goto(u, { waitUntil: "load" });
  await p.waitForLoadState("networkidle").catch(() => {});
};
let failed = 0;
async function step(name, fn) {
  errors = [];
  try {
    const note = await fn();
    assert.deepEqual(errors, [], "no browser errors");
    console.log(`✓ ${name}${note ? `: ${note}` : ""}`);
    return true;
  } catch (e) {
    failed++;
    console.log(`✗ ${name}: ${e.message.split("\n").slice(0, 5).join(" ").slice(0, 500)}`);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/fail-${name.replace(/\W+/g, "-")}.png` });
    return false;
  }
}
async function signIn(code) {
  await open("/admin/login");
  await p.locator('input[type="email"]').fill(email);
  await p.locator('input[type="password"]').fill(password);
  await p.locator('button[type="submit"]').click();
  if (code) {
    await p.getByRole("heading", { name: "One more step." }).waitFor();
    await p.locator("form input").first().fill(code);
    await p.locator('button[type="submit"]').click();
  }
  await p.waitForURL((u) => u.pathname.startsWith("/admin") && u.pathname !== "/admin/login");
}

let key = E2E_MFA_FILE && existsSync(E2E_MFA_FILE) ? readFileSync(E2E_MFA_FILE, "utf8") : "";
if (!key)
  await step("two-step set-up", async () => {
    await signIn();
    await open("/admin/leads");
    const forced = p.url().includes("/admin/account");
    await open("/admin/account");
    await button("Set up").click();
    key = await p.locator("span.font-mono").first().innerText();
    await p.getByLabel("Six-digit code").fill("000000");
    await button("Turn on").click();
    await p.waitForTimeout(800);
    assert.ok(await button("Turn on").count(), "a wrong code is refused");
    errors = []; // the refused code is logged by the browser as a failed request
    await p.getByLabel("Six-digit code").fill(totp(key));
    await button("Turn on").click();
    await p
      .getByText(/recovery code/i)
      .first()
      .waitFor();
    if (E2E_MFA_FILE) writeFileSync(E2E_MFA_FILE, key);
    await ctx.clearCookies();
    return forced ? "required before anything else" : "optional here";
  });
const signedIn = await step("sign in with a code", () => signIn(totp(key, 1)));

if (signedIn) {
  await step("dashboard", async () => {
    await open("/admin");
    assert.match(await p.locator("main").innerText(), /unread|new/i);
  });
  await step("every kind of enquiry arrived, with its messages queued", async () => {
    const seen = [];
    for (const kind of ["enquiry", "brief", "estimate", "consultation", "partner"]) {
      await open(`/admin/leads?kind=${kind}`);
      if (await p.locator('main a[href*="/admin/leads/"]', { hasText: "Test Visitor" }).count())
        seen.push(kind);
    }
    await open("/admin/deliveries");
    const queued = await p.locator("main tbody tr").count();
    assert.equal(seen.length, 5, `only found: ${seen.join(", ")} (run test:journeys first)`);
    assert.ok(queued >= 5, `${queued} messages`);
    return `${queued} messages on the first page of the log`;
  });
  await step("work an enquiry", async () => {
    await open("/admin/leads");
    await p.getByLabel("Search leads").fill("Test Visitor");
    await p.waitForTimeout(1200);
    await p.locator('main a[href*="/admin/leads/"]', { hasText: "Test Visitor" }).first().click();
    await p.waitForURL(/\/admin\/leads\/[0-9a-f-]{36}/);
    await p.getByRole("heading", { name: "Pipeline" }).waitFor();
    if (SHOTS)
      await p.screenshot({ path: `${SHOTS}/admin-lead-desktop.jpg`, type: "jpeg", fullPage: true });
    const status = p.getByLabel("Stage").or(p.getByLabel("Status")).first();
    await status.selectOption({ label: "Qualified" });
    // Adding a note reloads the lead; the unsaved status must survive it.
    await p.getByLabel("New note").fill("Journey test note");
    await button("Add note").click();
    await p.locator("main").getByText("Journey test note").first().waitFor();
    await p.waitForTimeout(800);
    await button("Save changes").click();
    await p.waitForTimeout(1200);
    await p.reload();
    await p.getByRole("heading", { name: "Pipeline" }).waitFor();
    assert.equal(await status.locator("option:checked").innerText(), "Qualified");
    return "note saved, moved to Qualified";
  });
  await step("notifications", async () => {
    await p.getByRole("button", { name: /^Notifications/ }).click();
    await p.waitForTimeout(500);
  });
  await step("export", async () => {
    await open("/admin/leads");
    const [d] = await Promise.all([
      p.waitForEvent("download"),
      p.getByRole("button", { name: /export/i }).click(),
    ]);
    const csv = readFileSync(await d.path(), "utf8");
    assert.match(csv, /VY-\d{4}-\d{5}/);
    return d.suggestedFilename();
  });
  await step("edit and preview a project", async () => {
    await open("/admin/projects");
    await p
      .locator('main a[href*="/admin/projects/"]', { hasText: "Linen Residence" })
      .first()
      .click();
    await p.waitForURL(/projects\/[0-9a-f-]{36}/);
    await button("Save").first().click();
    await p.getByText(/saved/i).first().waitFor();
    const id = /[0-9a-f-]{36}/.exec(p.url())[0];
    await open(`/admin/preview/project/${id}`);
    await p.getByRole("heading", { level: 1, name: "Linen Residence" }).waitFor();
  });
  const pages = [
    "",
    "leads",
    "deliveries",
    "leads/settings",
    "content",
    "content/page.home",
    "content/site.estimator",
    "landings",
    "projects",
    "materials",
    "articles",
    "services",
    "media",
    "categories",
    "suppliers",
    "users",
    "roles",
    "audit",
    "account",
  ];
  const firstOf = { landings: "", projects: "", materials: "", articles: "" };
  for (const size of ["desktop", "mobile"]) {
    await p.setViewportSize(
      size === "desktop" ? { width: 1360, height: 900 } : { width: 390, height: 844 },
    );
    const queue = [...pages, ...Object.values(firstOf).filter(Boolean)];
    for (const path of queue)
      await step(`page /admin/${path} (${size})`, async () => {
        await open(`/admin/${path}`);
        await p.locator("main h1").first().waitFor();
        await p.waitForTimeout(300);
        if (path in firstOf && !firstOf[path]) {
          const href = await p
            .locator(`main a[href^="/admin/${path}/"]:not([href$="/new"])`)
            .first()
            .getAttribute("href")
            .catch(() => null);
          if (href) queue.push((firstOf[path] = href.replace("/admin/", "")));
        }
        const wide = await p.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        if (SHOTS)
          await p.screenshot({
            path: `${SHOTS}/admin-${(path || "dashboard").replace(/[0-9a-f-]{36}/, "edit").replace(/\W+/g, "-")}-${size}.jpg`,
            type: "jpeg",
            quality: 72,
            fullPage: true,
          });
        assert.ok(wide <= 1, `scrolls sideways by ${wide}px`);
        await p.evaluate(axe);
        const bad = await p.evaluate(() =>
          window.axe
            .run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] })
            .then((r) => r.violations.map((v) => `${v.id}×${v.nodes.length} ${v.nodes[0].target}`)),
        );
        assert.deepEqual(bad, [], "accessibility");
      });
  }
}
await browser.close();
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
