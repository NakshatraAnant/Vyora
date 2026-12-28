import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { briefNotes, briefSummary, EMPTY_BRIEF } from "@/lib/brief";
import { projectInput } from "@/lib/schemas";
import { videoEmbed } from "@/lib/video";
import { getBlock, saveBlock } from "@/server/modules/content.service.server";
import { estimate, inr } from "@/server/modules/estimate.service.server";
import { publicLanding, publicLandings } from "@/server/modules/landing.service.server";
import {
  adminGetProject,
  adminListProjects,
  publicProject,
  publicProjects,
  saveProject,
} from "@/server/modules/portfolio.service.server";
import { getRevision, listRevisions } from "@/server/modules/revisions.service.server";
import { makeActor, setupTestDb } from "./db";

let t: Awaited<ReturnType<typeof setupTestDb>>;
let admin: Awaited<ReturnType<typeof makeActor>>;
beforeAll(async () => {
  t = await setupTestDb();
  admin = await makeActor(t.db, "super_admin");
});
afterAll(() => t.close());

describe("budget estimator", () => {
  const ask = { propertyType: "Apartment", finish: "Premium", areaSqft: 1000 };
  it("gives no figure until the business has entered rates, then uses exactly those", async () => {
    expect((await estimate(ask)).range).toBeNull();
    const cfg = await getBlock("site.estimator");
    await saveBlock(admin, "site.estimator", {
      ...cfg,
      rates: [{ propertyType: "Apartment", finish: "Premium", low: 2000, high: 3000 }],
    });
    expect((await estimate(ask)).range).toBe("₹20 lakh – ₹30 lakh");
    expect((await estimate({ ...ask, finish: "Bespoke" })).range).toBeNull();
    expect(inr(12_500_000)).toBe("₹1.3 crore");
  });
});

describe("case studies", () => {
  const row = async () => (await publicProjects())[0]!;
  it("labels every seeded study a concept and never shows a private budget", async () => {
    const p = (await publicProject((await row()).slug))!;
    expect(p.nature).toBe("concept");
    expect(p.caseStudy.budgetBand).toBe("");
    expect(p.caseStudy.comparisons[0]?.beforeLabel).not.toMatch(/before/i);
    expect(p.related.length).toBeGreaterThan(0);
  });

  it("shows the budget only with the client's permission, and keeps the earlier version", async () => {
    const { slug } = await row();
    const list = await adminListProjects({ page: 1, pageSize: 50 });
    const id = list.items.find((p) => p.slug === slug)!.id;
    const save = async (budgetAuthorised: boolean) => {
      const cur = await adminGetProject(id);
      await saveProject(
        admin,
        projectInput.parse({
          ...cur,
          caseStudy: { ...cur.caseStudy, budgetBand: "₹1 – 3 crore", budgetAuthorised },
        }),
      );
    };
    await save(false);
    expect((await publicProject(slug))!.caseStudy.budgetBand).toBe("");
    await save(true);
    expect((await publicProject(slug))!.caseStudy.budgetBand).toBe("₹1 – 3 crore");
    const history = await listRevisions("project", id);
    expect(history.length).toBe(2);
    const snap = (await getRevision(history[0]!.id)).snapshot;
    expect(projectInput.safeParse(snap).success).toBe(true);
  });

  it("embeds only known video hosts", () => {
    expect(videoEmbed("https://youtu.be/dQw4w9WgXcQ")?.src).toBe(
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
    );
    expect(videoEmbed("https://vimeo.com/123456789")?.kind).toBe("frame");
    expect(videoEmbed("https://cdn.example.test/a.mp4")?.kind).toBe("file");
    expect(videoEmbed("https://evil.example/embed/x")).toBeNull();
    expect(videoEmbed("javascript:alert(1)")).toBeNull();
  });
});

describe("city pages", () => {
  it("publishes six pages that do not repeat each other", async () => {
    const all = await publicLandings();
    expect(all.length).toBe(6);
    const pages = await Promise.all(all.map((p) => publicLanding(p.slug)));
    const bodies = pages.flatMap((p) => p!.sections.map((s) => s.body));
    expect(new Set(bodies).size).toBe(bodies.length);
    expect(pages.every((p) => p!.sections.map((s) => s.body).join(" ").length > 300)).toBe(true);
  });
});

describe("design brief", () => {
  const a = {
    projectType: "Residential",
    propertyType: "Villa",
    city: "Jaipur",
    area: "4000",
    budget: "₹1 – 3 crore",
    timeline: "Within 3 months",
  };
  it("is written only from the answers given", () => {
    const text = briefSummary(a, { ...EMPTY_BRIEF, scope: ["Kitchen"], styles: ["Earthen"] });
    expect(text).toContain("Jaipur");
    expect(text.toLowerCase()).toContain("kitchen");
    expect(text).not.toMatch(/undefined|null|recommend/i);
    expect(Array.isArray(briefNotes(a, EMPTY_BRIEF))).toBe(true);
  });
});
