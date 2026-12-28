// @vitest-environment node
/** Regression tests for bugs found in the code review of 2 Dec 2026. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { articleInput, projectInput, termInput } from "@/lib/schemas";
import { seoHead } from "@/lib/seo";
import { actorFromToken, createSession } from "@/server/auth/auth.service.server";
import * as schema from "@/server/db/schema";
import { seed } from "@/server/db/seed";
import { isHttpsRequest, proxyLooksUnconfigured, resolveClientIp } from "@/server/lib/client-ip";
import { deleteArticle, saveArticle } from "@/server/modules/insights.service.server";
import { startOfDayInZone, submitEnquiry } from "@/server/modules/leads.service.server";
import { mediaUsage, uploadMedia } from "@/server/modules/media.service.server";
import { deleteProject, saveProject, saveTerm } from "@/server/modules/portfolio.service.server";
import { memoryStorageForTests, setStorageForTests } from "@/server/storage/storage.server";
import { makeActor, setupTestDb, validEnquiry } from "./db";

let t: Awaited<ReturnType<typeof setupTestDb>>;
beforeAll(async () => {
  t = await setupTestDb();
  setStorageForTests(memoryStorageForTests());
}, 60_000);
afterAll(async () => {
  setStorageForTests(undefined);
  await t.close();
});

const headers = (h: Record<string, string>) => (n: string) => h[n.toLowerCase()];

describe("client IP resolution (rate-limit bypass)", () => {
  it("ignores a client-supplied X-Forwarded-For unless a trusted proxy is configured", () => {
    const h = headers({ "x-forwarded-for": "1.2.3.4" });
    expect(resolveClientIp({ header: h, socketIp: "9.9.9.9", trustProxy: false })).toBe("9.9.9.9");
    expect(resolveClientIp({ header: h, socketIp: "9.9.9.9", trustProxy: true })).toBe("1.2.3.4");
  });
  it("notices a proxy that was not configured, but not a visitor's own header", () => {
    const h = headers({ "x-forwarded-for": "1.2.3.4" });
    resolveClientIp({ header: h, socketIp: "9.9.9.9", trustProxy: false });
    expect(proxyLooksUnconfigured()).toBe(false);
    resolveClientIp({ header: h, socketIp: "10.0.0.7", trustProxy: false });
    expect(proxyLooksUnconfigured()).toBe(true);
  });
  it("prefers Cloudflare's edge-set header", () => {
    const h = headers({ "cf-connecting-ip": "5.6.7.8", "x-forwarded-for": "1.2.3.4" });
    expect(resolveClientIp({ header: h, socketIp: "9.9.9.9", trustProxy: true })).toBe("5.6.7.8");
  });
  it("detects HTTPS behind proxies only when trusted", () => {
    const h = headers({ "x-forwarded-proto": "https" });
    expect(isHttpsRequest({ protocol: "http:", header: h, trustProxy: false })).toBe(false);
    expect(isHttpsRequest({ protocol: "http:", header: h, trustProxy: true })).toBe(true);
    expect(isHttpsRequest({ protocol: "https:", header: headers({}), trustProxy: false })).toBe(
      true,
    );
  });
});

describe("follow-up 'today' uses the viewer's timezone", () => {
  it("computes the start of an IST day from a UTC server clock", () => {
    // 20:00 UTC on 1 Dec is 01:30 IST on 2 Dec → IST day starts 1 Dec 18:30 UTC.
    const start = startOfDayInZone(new Date("2026-12-01T20:00:00Z"), -330);
    expect(start.toISOString()).toBe("2026-12-01T18:30:00.000Z");
  });
});

describe("sliding sessions refresh the cookie", () => {
  it("reports a renewed expiry when the session is extended", async () => {
    const admin = await makeActor(t.db, "admin", "slide@vyora.test");
    const s = await createSession(admin.id, { ipHash: null, userAgent: null });
    expect((await actorFromToken(s.token, null))?.renewedUntil).toBeUndefined();
    await t.db
      .update(schema.sessions)
      .set({ lastSeenAt: new Date(Date.now() - 10 * 60_000) })
      .where(eq(schema.sessions.id, s.sessionId));
    const renewed = (await actorFromToken(s.token, null))?.renewedUntil;
    expect(renewed).toBeInstanceOf(Date);
    expect(renewed!.getTime()).toBeGreaterThan(s.expiresAt.getTime() - 1000);
  });
});

describe("soft delete releases the slug", () => {
  it("lets a new project and article reuse a deleted one's URL", async () => {
    const admin = await makeActor(t.db, "admin", "slug@vyora.test");
    const p = await saveProject(
      admin,
      projectInput.parse({
        slug: "reuse-me",
        title: "Old",
        projectNature: "concept",
        publicationStatus: "draft",
      }),
    );
    await deleteProject(admin, p.id);
    const again = await saveProject(
      admin,
      projectInput.parse({
        slug: "reuse-me",
        title: "New",
        projectNature: "concept",
        publicationStatus: "draft",
      }),
    );
    expect(again.slug).toBe("reuse-me");
    const [old] = await t.db
      .select()
      .from(schema.portfolioProjects)
      .where(eq(schema.portfolioProjects.id, p.id));
    expect(old?.slug).toMatch(/^reuse-me--deleted-/);

    const a = await saveArticle(
      admin,
      articleInput.parse({ slug: "reuse-note", title: "Note A", publicationStatus: "draft" }),
    );
    await deleteArticle(admin, a.id);
    await expect(
      saveArticle(
        admin,
        articleInput.parse({ slug: "reuse-note", title: "Note B", publicationStatus: "draft" }),
      ),
    ).resolves.toMatchObject({ slug: "reuse-note" });
  });
});

describe("media usage ignores deleted projects", () => {
  it("an image only in a deleted project's gallery is free to delete", async () => {
    const admin = await makeActor(t.db, "admin", "gallery@vyora.test");
    const png = Uint8Array.from(
      atob(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      ),
      (c) => c.charCodeAt(0),
    );
    const item = await uploadMedia(admin, { name: "g.png", bytes: png }, { alt: "", folder: "t" });
    const p = await saveProject(
      admin,
      projectInput.parse({
        slug: "gallery-p",
        title: "Gallery P",
        projectNature: "concept",
        publicationStatus: "draft",
        galleryIds: [item.id],
      }),
    );
    expect(await mediaUsage(item.id)).toHaveLength(1);
    await deleteProject(admin, p.id);
    expect(await mediaUsage(item.id)).toHaveLength(0);
  });
});

describe("categories are scoped to their module", () => {
  it("an Insights editor cannot edit project categories", async () => {
    const cm = await makeActor(t.db, "content_manager", "cats-cm@vyora.test");
    const pm = await makeActor(t.db, "project_manager", "cats-pm@vyora.test");
    await expect(
      saveTerm(
        pm,
        termInput.parse({ taxonomy: "article_category", label: "Sneaky", slug: "sneaky" }),
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      saveTerm(
        pm,
        termInput.parse({ taxonomy: "project_category", label: "Studio", slug: "studio" }),
      ),
    ).resolves.toBeTruthy();
    // An id from another taxonomy is not editable through this one.
    const [articleTerm] = await t.db
      .select()
      .from(schema.taxonomyTerms)
      .where(eq(schema.taxonomyTerms.taxonomy, "article_category"));
    await expect(
      saveTerm(
        cm,
        termInput.parse({
          id: articleTerm!.id,
          taxonomy: "project_category",
          label: "Moved",
          slug: "moved",
        }),
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("re-running the seed never rewinds lead references", () => {
  it("keeps references unique across a seed re-run", async () => {
    const r1 = await submitEnquiry(validEnquiry({ email: "seq1@example.test" }), {
      ipHash: "seq-1",
    });
    const r2 = await submitEnquiry(validEnquiry({ email: "seq2@example.test" }), {
      ipHash: "seq-2",
    });
    await t.db.update(schema.leads).set({ deletedAt: new Date() }); // soft-deleted rows still hold their references
    await seed(t.db);
    const r3 = await submitEnquiry(validEnquiry({ email: "seq3@example.test" }), {
      ipHash: "seq-3",
    });
    expect(r1.ok && r2.ok && r3.ok).toBe(true);
    const refs = [r1, r2, r3].map((r) => (r.ok ? r.reference : ""));
    expect(new Set(refs).size).toBe(3);
  });
});

describe("SEO share image fallback", () => {
  it("uses the admin's default share image when a page has none", () => {
    const matches = [
      {
        loaderData: {
          siteUrl: "https://vyora.example",
          "site.seo": { shareImage: "media:00000000-0000-0000-0000-000000000000" },
        },
      },
    ];
    const head = seoHead({ title: "Contact", description: "d", path: "/contact", matches });
    expect(head.meta).toContainEqual({
      property: "og:image",
      content: "https://vyora.example/media/00000000-0000-0000-0000-000000000000",
    });
  });
});
