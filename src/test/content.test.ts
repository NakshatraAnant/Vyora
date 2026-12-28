// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { projectInput, serviceInput, articleInput } from "@/lib/schemas";
import * as schema from "@/server/db/schema";
import {
  adminListServices,
  publicServices,
  publicVerticals,
  saveService,
} from "@/server/modules/catalog.service.server";
import { getBlock, saveBlock } from "@/server/modules/content.service.server";
import {
  publicArticle,
  publicArticles,
  saveArticle,
} from "@/server/modules/insights.service.server";
import { deleteMedia, mediaUsage, uploadMedia } from "@/server/modules/media.service.server";
import { publicMaterials } from "@/server/modules/materials.service.server";
import {
  deleteProject,
  publicProject,
  publicProjects,
  saveProject,
} from "@/server/modules/portfolio.service.server";
import { memoryStorageForTests, setStorageForTests } from "@/server/storage/storage.server";
import { sniffImage } from "@/server/storage/image-sniff";
import { makeActor, setupTestDb } from "./db";

let t: Awaited<ReturnType<typeof setupTestDb>>;
beforeAll(async () => {
  t = await setupTestDb();
  setStorageForTests(memoryStorageForTests());
}, 60_000);
afterAll(async () => {
  setStorageForTests(undefined);
  await t.close();
});

describe("seeded website content", () => {
  it("publishes the original concepts, services, materials and sample articles honestly labelled", async () => {
    const projects = await publicProjects();
    expect(projects.length).toBe(6);
    expect(projects.every((p) => p.nature === "concept")).toBe(true);
    expect((await publicArticles()).every((a) => a.isSample)).toBe(true);
    expect((await publicMaterials()).length).toBe(21);
    const verticals = await publicVerticals();
    expect(verticals.map((v) => v.name)).toEqual([
      "VYORA Homes",
      "VYORA Atelier",
      "VYORA Workplace",
    ]); // planned Hospitality stays unpublished
    const services = await publicServices();
    expect(services.filter((s) => s.availability === "planned").length).toBe(5);
  });

  it("never claims architecture as a VYORA service in seeded copy", async () => {
    const services = await adminListServices();
    const text = JSON.stringify(services.map((s) => [s.description, s.scope]));
    expect(text).not.toMatch(/interior architecture/i);
    const workplace = await getBlock("page.workplace");
    expect(JSON.stringify(workplace.pillars)).not.toMatch(/Architecture,/);
    expect((await getBlock("page.about")).modelIntro).toMatch(/independent registered architects/);
  });
});

describe("publishing workflow", () => {
  it("a draft project is hidden until published, and deleted projects disappear", async () => {
    const pm = await makeActor(t.db, "project_manager");
    const admin = await makeActor(t.db, "admin");
    const input = projectInput.parse({
      slug: "garden-room",
      title: "Garden Room",
      projectNature: "concept",
      publicationStatus: "draft",
    });
    const p = await saveProject(pm, input);
    expect(await publicProject("garden-room")).toBeNull();
    // Project managers can edit but not publish.
    await expect(
      saveProject(pm, { ...input, id: p.id, publicationStatus: "published" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await saveProject(admin, { ...input, id: p.id, publicationStatus: "published" });
    expect((await publicProject("garden-room"))?.title).toBe("Garden Room");
    await deleteProject(admin, p.id);
    expect(await publicProject("garden-room")).toBeNull();
    const log = await t.db
      .select()
      .from(schema.auditLogs)
      .where(eq(schema.auditLogs.entityId, p.id));
    expect(log.map((l) => l.action)).toEqual(
      expect.arrayContaining(["project.created", "project.published", "project.deleted"]),
    );
  });

  it("duplicate slugs are rejected with a field error", async () => {
    const admin = await makeActor(t.db, "admin", "admin-slug@vyora.test");
    await expect(
      saveProject(
        admin,
        projectInput.parse({
          slug: "travertine-house",
          title: "Copy",
          projectNature: "concept",
          publicationStatus: "draft",
        }),
      ),
    ).rejects.toMatchObject({ code: "CONFLICT", fieldErrors: { slug: expect.any(String) } });
  });

  it("a scheduled article appears only once its publish time passes", async () => {
    const cm = await makeActor(t.db, "content_manager");
    const future = new Date(Date.now() + 3600_000).toISOString();
    const a = await saveArticle(
      cm,
      articleInput.parse({
        slug: "future-note",
        title: "Future Note",
        body: "Hello",
        publicationStatus: "published",
        publishedAt: future,
      }),
    );
    expect(await publicArticle("future-note")).toBeNull();
    await t.db
      .update(schema.articles)
      .set({ publishedAt: new Date(Date.now() - 1000) })
      .where(eq(schema.articles.id, a.id));
    expect((await publicArticle("future-note"))?.title).toBe("Future Note");
  });

  it("service updates appear on the public services list", async () => {
    const cm = await makeActor(t.db, "content_manager", "cm2@vyora.test");
    const s = (await adminListServices()).find((x) => x.slug === "renovation")!;
    await saveService(
      cm,
      serviceInput.parse({
        ...s,
        description: "Updated description for test.",
        relatedProjectIds: [],
      }),
    );
    expect((await publicServices()).find((x) => x.slug === "renovation")?.description).toBe(
      "Updated description for test.",
    );
  });

  it("read-only users cannot write content", async () => {
    const viewer = await makeActor(t.db, "viewer");
    await expect(
      saveProject(
        viewer,
        projectInput.parse({
          slug: "nope",
          title: "Nope",
          projectNature: "concept",
          publicationStatus: "published",
        }),
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("content blocks", () => {
  it("validates structure and rejects unsafe values", async () => {
    const admin = await makeActor(t.db, "admin", "admin-blocks@vyora.test");
    await expect(
      saveBlock(admin, "site.navigation", {
        items: [{ label: "Evil", to: "javascript:alert(1)" }],
      }),
    ).rejects.toThrow();
    await expect(
      saveBlock(admin, "page.home", { heroImage: "https://evil.example/x.png" }),
    ).rejects.toThrow();
    await expect(saveBlock(admin, "site.unknown", {})).rejects.toMatchObject({ code: "NOT_FOUND" });
    const contact = await getBlock("site.contact");
    await saveBlock(admin, "site.contact", { ...contact, email: "studio@example.test" });
    expect((await getBlock("site.contact")).email).toBe("studio@example.test");
  });
});

describe("media", () => {
  // 1x1 PNG
  const png = Uint8Array.from(
    atob(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    ),
    (c) => c.charCodeAt(0),
  );

  it("sniffs real image bytes and rejects disguised files", () => {
    expect(sniffImage(png)).toMatchObject({ mime: "image/png", width: 1, height: 1 });
    expect(
      sniffImage(
        new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'></svg>        "),
      ),
    ).toBeNull();
  });

  it("uploads to storage, blocks deletion while in use, then deletes", async () => {
    const admin = await makeActor(t.db, "admin", "admin-media@vyora.test");
    await expect(
      uploadMedia(
        admin,
        { name: "x.png", bytes: new TextEncoder().encode("not an image at all!") },
        { alt: "", folder: "t" },
      ),
    ).rejects.toMatchObject({ code: "VALIDATION" });
    const item = await uploadMedia(
      admin,
      { name: "dot.png", bytes: png },
      { alt: "Dot", folder: "tests" },
    );
    expect(item.ref).toBe(`media:${item.id}`);
    const p = await saveProject(
      admin,
      projectInput.parse({
        slug: "uses-dot",
        title: "Uses Dot",
        projectNature: "concept",
        publicationStatus: "draft",
        coverId: item.id,
      }),
    );
    expect(await mediaUsage(item.id)).toEqual([expect.stringContaining("Uses Dot")]);
    await expect(deleteMedia(admin, item.id)).rejects.toMatchObject({ code: "CONFLICT" });
    await deleteProject(admin, p.id);
    await deleteMedia(admin, item.id);
    const bundled = (
      await t.db.select().from(schema.media).where(eq(schema.media.kind, "bundled"))
    )[0]!;
    await expect(deleteMedia(admin, bundled.id)).rejects.toMatchObject({ code: "CONFLICT" });
  });
});
