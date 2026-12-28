// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import * as schema from "@/server/db/schema";
import {
  addLeadNote,
  clearDuplicateFlag,
  createManualLead,
  getLead,
  leadStats,
  listLeads,
  listStatuses,
  submitEnquiry,
  updateLead,
} from "@/server/modules/leads.service.server";
import { makeActor, setupTestDb, validEnquiry } from "./db";

let t: Awaited<ReturnType<typeof setupTestDb>>;
beforeAll(async () => {
  t = await setupTestDb();
}, 60_000);
afterAll(async () => {
  await t.close();
});

describe("public enquiry intake", () => {
  it("stores a valid enquiry with a reference, default status and consent timestamp", async () => {
    const r = await submitEnquiry(validEnquiry(), { ipHash: "ip-a" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.reference).toMatch(/^VY-\d{4}-\d{5}$/);
    const [lead] = await t.db
      .select()
      .from(schema.leads)
      .where(eq(schema.leads.reference, r.reference));
    expect(lead?.name).toBe("Asha Test");
    expect(lead?.areaSqft).toBe(2400);
    expect(lead?.consentAt).toBeInstanceOf(Date);
    expect(lead?.phoneNormalized).toBe("9876543210");
    const [status] = await t.db
      .select()
      .from(schema.leadStatuses)
      .where(eq(schema.leadStatuses.id, lead!.statusId));
    expect(status?.key).toBe("new");
  });

  it("rejects invalid data with field-level errors and stores nothing", async () => {
    const before = (await t.db.select().from(schema.leads)).length;
    const r = await submitEnquiry(
      validEnquiry({ email: "not-an-email", description: "short", consent: false }),
      { ipHash: "ip-b" },
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(Object.keys(r.fieldErrors ?? {})).toEqual(
      expect.arrayContaining(["email", "description", "consent"]),
    );
    expect((await t.db.select().from(schema.leads)).length).toBe(before);
  });

  it("rejects choices that are not configured options", async () => {
    const r = await submitEnquiry(
      validEnquiry({ budget: "Unlimited!!", email: "x1@example.test" }),
      { ipHash: "ip-c" },
    );
    expect(r).toMatchObject({ ok: false, fieldErrors: { budget: expect.any(String) } });
  });

  it("keeps honeypot and too-fast submissions as suspected spam without alerting anyone", async () => {
    expect(
      (
        await submitEnquiry(validEnquiry({ website: "http://spam", email: "bot@example.test" }), {
          ipHash: "ip-d",
        })
      ).ok,
    ).toBe(true);
    expect(
      (
        await submitEnquiry(validEnquiry({ elapsedMs: 300, email: "bot2@example.test" }), {
          ipHash: "ip-d",
        })
      ).ok,
    ).toBe(true);
    const bots = (await t.db.select().from(schema.leads)).filter((l) => l.email.startsWith("bot"));
    expect(bots.map((l) => l.isSpam)).toEqual([true, true]);
    const queued = await t.db.select().from(schema.outbox);
    expect(queued.some((m) => bots.some((b) => b.id === m.leadId))).toBe(false);
    const admin = await makeActor(t.db, "admin", "spam-view@vyora.test");
    expect((await listLeads(admin, {})).items.some((l) => l.email.startsWith("bot"))).toBe(false);
    expect((await listLeads(admin, { spam: true })).total).toBe(2);
    expect((await leadStats(admin)).spamToCheck).toBe(2);
  });

  it("flags (but never merges) a repeat enquiry with the same phone", async () => {
    const r = await submitEnquiry(
      validEnquiry({ name: "Different Name", email: "other@example.test", phone: "098765 43210" }),
      { ipHash: "ip-e" },
    );
    expect(r.ok).toBe(true);
    const rows = await t.db.select().from(schema.leads);
    const dup = rows.find((l) => l.email === "other@example.test")!;
    expect(dup.possibleDuplicateOfId).not.toBeNull();
    expect(rows.filter((l) => l.phoneNormalized === "9876543210" && !l.isSpam).length).toBe(2);
  });

  it("rate-limits repeated submissions from one IP", async () => {
    const results = [];
    for (let i = 0; i < 32; i++)
      results.push(
        await submitEnquiry(validEnquiry({ email: `burst${i}@example.test` }), {
          ipHash: "ip-burst",
        }),
      );
    expect(results.slice(0, 30).every((r) => r.ok)).toBe(true);
    expect(results[31]!.ok).toBe(false);
  });
});

describe("lead management and access control", () => {
  it("admin updates status, follow-up, note and sees full activity", async () => {
    const admin = await makeActor(t.db, "admin");
    const list = await listLeads(admin, { pageSize: 50 });
    const lead = list.items.find((l) => l.email === "asha@example.test")!;
    const statuses = await listStatuses();
    const contacted = statuses.find((s) => s.key === "contacted")!;
    await updateLead(admin, {
      id: lead.id,
      statusId: contacted.id,
      priority: "high",
      nextFollowUpAt: new Date(Date.now() + 86400_000).toISOString(),
    });
    await addLeadNote(admin, lead.id, "Called — site visit next week.");
    const d = await getLead(admin, lead.id);
    expect(d.status.key).toBe("contacted");
    expect(d.lead.firstContactedAt).not.toBeNull();
    expect(d.notes[0]?.body).toContain("site visit");
    expect(d.activity.map((a) => a.type)).toEqual(
      expect.arrayContaining([
        "status_changed",
        "priority_changed",
        "follow_up_set",
        "note_added",
        "created",
      ]),
    );
    const audit = await t.db
      .select()
      .from(schema.auditLogs)
      .where(eq(schema.auditLogs.entityId, lead.id));
    expect(audit.length).toBeGreaterThan(0);
  });

  it("requires a reason when a lead is marked lost", async () => {
    const admin = await makeActor(t.db, "admin", "admin2@vyora.test");
    const lead = (await listLeads(admin, { pageSize: 5 })).items[0]!;
    const lost = (await listStatuses()).find((s) => s.key === "lost")!;
    await expect(updateLead(admin, { id: lead.id, statusId: lost.id })).rejects.toMatchObject({
      code: "VALIDATION",
    });
    await updateLead(admin, { id: lead.id, statusId: lost.id, lostReason: "Budget mismatch" });
    expect((await getLead(admin, lead.id)).lead.lostReason).toBe("Budget mismatch");
  });

  it("sales executives only see and change leads assigned to them", async () => {
    const mgr = await makeActor(t.db, "sales_manager");
    const exec = await makeActor(t.db, "sales_executive");
    const all = await listLeads(mgr, { pageSize: 50 });
    const target = all.items[0]!;
    expect((await listLeads(exec, {})).total).toBe(0);
    await expect(getLead(exec, target.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(updateLead(exec, { id: target.id, priority: "low" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await updateLead(mgr, { id: target.id, assignedToId: exec.id });
    expect((await listLeads(exec, {})).total).toBe(1);
    await updateLead(exec, { id: target.id, priority: "urgent" });
    // ...but may not reassign it.
    await expect(updateLead(exec, { id: target.id, assignedToId: mgr.id })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("read-only users have no access to personal data in leads", async () => {
    const viewer = await makeActor(t.db, "viewer");
    await expect(listLeads(viewer, {})).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(leadStats(viewer)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("manual leads by an assigned-only user are assigned to them; duplicate flags can be cleared", async () => {
    const exec = await makeActor(t.db, "sales_executive", "exec2@vyora.test");
    const r = await createManualLead(exec, {
      name: "Walk In",
      email: "asha@example.test",
      city: "Delhi",
      source: "walk_in",
    });
    const d = await getLead(exec, r.id);
    expect(d.lead.assignedToId).toBe(exec.id);
    expect(d.duplicateOf).not.toBeNull();
    await clearDuplicateFlag(exec, r.id);
    expect((await getLead(exec, r.id)).duplicateOf).toBeNull();
  });

  it("filters, searches and paginates", async () => {
    const admin = await makeActor(t.db, "admin", "admin3@vyora.test");
    const page1 = await listLeads(admin, { pageSize: 5, page: 1 });
    const page2 = await listLeads(admin, { pageSize: 5, page: 2 });
    expect(page1.items.length).toBe(5);
    expect(page1.total).toBeGreaterThan(5);
    expect(page2.items[0]?.id).not.toBe(page1.items[0]?.id);
    expect((await listLeads(admin, { q: "burst3" })).total).toBe(1);
    expect(
      (await listLeads(admin, { duplicates: true })).items.every((l) => l.possibleDuplicate),
    ).toBe(true);
  });
});
