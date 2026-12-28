/**
 * Walks through what visitors do, in a real browser: enquiry with an attachment, brief, budget,
 * consultation, partner form, portfolio filter, gallery, comparison slider, saved boards and the
 * mobile menu.
 *
 *   npm run test:journeys                       # http://localhost:8080
 *   BASE=http://localhost:4173 npm run test:journeys -- enquiry menu
 *
 * It sends real enquiries (synthetic people, example.test addresses), so it only runs against
 * this machine unless ALLOW_WRITES=1 is set for a staging site.
 */
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const BASE = process.env.BASE ?? "http://localhost:8080";
if (
  !["localhost", "127.0.0.1"].includes(new URL(BASE).hostname) &&
  process.env.ALLOW_WRITES !== "1"
) {
  console.error("Refusing to send test enquiries to a site that isn't on this machine.");
  process.exit(2);
}
const REF = /VY-\d{4}-\d{5}/;
const run = Date.now().toString().slice(-7);
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
const pdf = Buffer.from(`%PDF-1.4\n${"% synthetic test file\n".repeat(10)}%%EOF`);

const next = (p, name = "Continue") => p.getByRole("button", { name, exact: true }).click();
/** Click the first option of the group with this label. */
const pick = (p, label, nth = 0) =>
  p.getByRole("group", { name: label }).locator("label").nth(nth).click();
async function contact(p, n) {
  // Forms finished in under 2.5 seconds are treated as suspected spam; people take longer.
  await p.waitForTimeout(2600);
  await p.getByLabel("Full name").fill("Test Visitor");
  await p.getByRole("textbox", { name: "Email" }).fill(`journey-${run}-${n}@example.test`);
  await p.getByRole("textbox", { name: "Phone" }).fill(`98${run}${n}`);
  await p.getByRole("textbox", { name: "City" }).fill("Jaipur");
}
const consent = (p) => p.getByRole("checkbox", { name: /I agree/ }).check();
const reference = async (p) => {
  await p.getByText(REF).first().waitFor({ timeout: 20000 });
  return REF.exec(await p.locator("main").innerText())[0];
};

const journeys = {
  async enquiry(p) {
    await p.goto("/contact");
    await next(p);
    assert.ok(await p.getByRole("alert").count(), "empty form shows errors");
    await contact(p, 1);
    await next(p);
    await pick(p, "Project type");
    await pick(p, "Property type");
    await p.getByLabel(/Approximate area/).fill("1,800");
    await next(p);
    await pick(p, "Estimated budget");
    await pick(p, "Expected timeline");
    await next(p);
    await p.getByLabel("Tell us about the project").fill("Synthetic journey test, please ignore.");
    await p.locator('input[type="file"]').setInputFiles([
      { name: "photo.png", mimeType: "image/png", buffer: png },
      { name: "plan.pdf", mimeType: "application/pdf", buffer: pdf },
    ]);
    await next(p, "Send enquiry");
    assert.ok(await p.getByText(/Please confirm we may use/).count(), "consent is required");
    await consent(p);
    await next(p, "Send enquiry");
    const ref = await reference(p);
    assert.equal(await p.getByText(/couldn.t be (sent|uploaded)|did not upload/i).count(), 0);
    return ref;
  },
  async brief(p) {
    await p.goto("/brief");
    await next(p, "Begin");
    for (const step of [
      "choice",
      "choice",
      "city",
      "area",
      "choice",
      "style",
      "choice",
      "choice",
    ]) {
      if (step === "city") await p.getByRole("textbox", { name: "City" }).fill("Jaipur");
      else if (step === "area") await p.getByLabel(/Area in sq ft/).fill("2400");
      else await p.locator("form fieldset label").first().click();
      await next(p);
    }
    await p.locator("form fieldset label").first().click();
    await next(p);
    // A closed tab keeps the answers.
    await p.reload();
    await next(p, "Continue your brief");
    assert.ok(await p.locator("form fieldset input:checked").count(), "draft was kept");
    for (let i = 0; i < 9; i++) await next(p);
    await p.locator("form fieldset label").first().click();
    await next(p, "See my brief");
    await p.getByRole("heading", { name: "Your brief", exact: true }).waitFor();
    assert.match(await p.locator("main").innerText(), /2,?400 sq ft/);
    await contact(p, 2);
    await consent(p);
    await p.locator('main button[type="submit"]').click();
    return reference(p);
  },
  async estimate(p) {
    await p.goto("/estimate");
    await pick(p, "Property type");
    await p.getByLabel("Area in sq ft").fill("1500");
    await pick(p, "Finish level");
    await next(p, "See where that stands");
    await p.getByRole("heading", { name: /needs a person|Preliminary range/ }).waitFor();
    await contact(p, 3);
    await consent(p);
    await next(p, "Send to VYORA");
    return reference(p);
  },
  async consultation(p) {
    await p.goto("/consultation");
    await pick(p, "How would you like to meet?");
    const day = new Date(Date.now() + 7 * 86400000).toLocaleDateString("en-CA");
    await p.getByLabel("First choice").fill(day);
    await pick(p, "Time of day");
    await pick(p, "What is it about?");
    await contact(p, 4);
    await consent(p);
    await next(p, "Request the meeting");
    return reference(p);
  },
  async partner(p) {
    await p.goto("/partners");
    await pick(p, "You are");
    await p.getByLabel(/What would you like to do together/).fill("Synthetic journey test.");
    await contact(p, 5);
    await consent(p);
    await next(p, "Send");
    return reference(p);
  },
  async filter(p) {
    await p.goto("/projects");
    const cards = p.locator('main a[href^="/projects/"]');
    const all = await cards.count();
    await p.locator("main nav a", { hasText: "Workplace" }).click();
    await p.waitForURL(/category=/);
    await p.waitForTimeout(900);
    const some = await cards.count();
    assert.ok(some > 0 && some < all, `filter shows ${some} of ${all}`);
    await p.reload();
    assert.equal(await cards.count(), some, "filter survives a reload");
    return `${some} of ${all} shown`;
  },
  async gallery(p) {
    await p.goto("/homes");
    const tile = p.getByRole("button", { name: /Bathrooms/ });
    await tile.scrollIntoViewIfNeeded();
    await p.waitForFunction(
      (el) => el.complete && el.naturalWidth > 0,
      await tile.locator("img").elementHandle(),
    );
    await tile.click();
    const box = p.getByRole("dialog", { name: "Image gallery" });
    await box.waitFor();
    const src = () => box.locator("img").first().getAttribute("src");
    const first = await src();
    await p.keyboard.press("ArrowLeft");
    await p.waitForTimeout(600);
    assert.notEqual(await src(), first, "arrow key changes the image");
    await p.keyboard.press("Escape");
    await box.waitFor({ state: "detached" });
    return "opens, moves with arrow keys, closes with Escape";
  },
  async slider(p) {
    await p.goto("/");
    const s = p.locator('main input[type="range"]').first();
    await s.scrollIntoViewIfNeeded();
    const before = await s.inputValue();
    await s.focus();
    await p.keyboard.press("ArrowRight");
    assert.notEqual(await s.inputValue(), before);
    return "moves with the keyboard";
  },
  async boards(p) {
    await p.goto("/inspiration");
    const save = p.getByRole("button", { name: /^Save/ }).first();
    await save.scrollIntoViewIfNeeded();
    await save.click();
    await p.reload();
    assert.ok(
      await p.getByRole("button", { name: /^(Saved|Remove)/ }).count(),
      "saved board survives a reload",
    );
    return "saved board survives a reload";
  },
  async menu(p) {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto("/");
    await p.getByRole("button", { name: "Open menu" }).click();
    await p
      .getByRole("navigation", { name: "Mobile" })
      .getByRole("link", { name: "Materials" })
      .click();
    await p.waitForURL(/\/materials/);
    await p.getByRole("dialog", { name: "Menu" }).waitFor({ state: "hidden" });
    return "opens, navigates and closes";
  },
};

const wanted = process.argv.slice(2);
const list = Object.entries(journeys).filter(([k]) => !wanted.length || wanted.includes(k));
const browser = await chromium.launch({
  channel: process.env.CHANNEL ?? "chrome",
  args: ["--disable-gpu", "--disable-extensions", "--disable-background-networking"],
});
let failed = 0;
for (const [name, go] of list) {
  const ctx = await browser.newContext({
    baseURL: BASE,
    viewport: { width: 1280, height: 900 },
    reducedMotion: "reduce",
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
  // React attaches handlers after load; acting sooner would lose the click.
  const goto = page.goto.bind(page);
  page.goto = async (u) => {
    await goto(u, { waitUntil: "load" });
    await page.waitForTimeout(700);
  };
  const reload = page.reload.bind(page);
  page.reload = async () => {
    await reload({ waitUntil: "load" });
    await page.waitForTimeout(700);
  };
  try {
    const note = await go(page);
    assert.deepEqual(errors, [], "no browser errors");
    console.log(`✓ ${name}: ${note}`);
  } catch (e) {
    failed++;
    console.log(`✗ ${name}: ${e.message.split("\n").slice(0, 4).join(" ").slice(0, 400)}`);
    if (process.env.SHOTS)
      await page.screenshot({ path: `${process.env.SHOTS}/fail-${name}.png` }).catch(() => {});
  }
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
