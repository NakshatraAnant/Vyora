import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/server/db/schema";
import {
  DeliveryError,
  setTransportsForTests,
  type EmailMessage,
} from "@/server/notify/transports.server";
import {
  createReminders,
  dispatchOutbox,
  markNotificationsRead,
  MAX_ATTEMPTS,
  myNotifications,
  retryDelivery,
} from "@/server/modules/notifications.service.server";
import {
  exportLeads,
  getLead,
  listLeads,
  logContact,
  submitEnquiry,
  updateLead,
} from "@/server/modules/leads.service.server";
import { makeActor, setupTestDb, validEnquiry } from "./db";

let t: Awaited<ReturnType<typeof setupTestDb>>;
let n = 0;
beforeAll(async () => {
  t = await setupTestDb();
  await makeActor(t.db, "admin");
  await makeActor(t.db, "sales_executive");
  await makeActor(t.db, "content_manager");
});
afterEach(() => setTransportsForTests(undefined));
afterAll(() => t.close());

const enquire = async (over: Record<string, unknown> = {}) => {
  n++;
  const email = `lead${n}@example.test`;
  const r = await submitEnquiry(validEnquiry({ email, phone: `98000000${10 + n}`, ...over }), {
    ipHash: `ip-${n}`,
  });
  if (!r.ok) throw new Error(JSON.stringify(r));
  const [lead] = await t.db.select().from(schema.leads).where(eq(schema.leads.email, email));
  const box = () => t.db.select().from(schema.outbox).where(eq(schema.outbox.leadId, lead!.id));
  return { result: r, lead: lead!, box };
};
const makeDue = (leadId: string) =>
  t.db
    .update(schema.outbox)
    .set({ nextAttemptAt: new Date(0) })
    .where(eq(schema.outbox.leadId, leadId));

describe("lead notifications", () => {
  it("alerts the team, acknowledges the customer, and tells only people who may see leads", async () => {
    const sent: EmailMessage[] = [];
    setTransportsForTests({ email: async (m) => (sent.push(m), "id"), webhook: null });
    const { lead, box } = await enquire({ description: "Please call <b>me</b> about SECRET-TEXT" });
    expect(sent.map((m) => m.to).sort()).toEqual(["admin@vyora.test", lead.email].sort());
    const team = sent.find((m) => m.to === "admin@vyora.test")!;
    expect(team.html).toContain("&#60;b&#62;me&#60;/b&#62;");
    expect(team.html).not.toContain("<b>me</b>");
    const ack = sent.find((m) => m.to === lead.email)!;
    expect(ack.text).toContain(lead.reference);
    expect(ack.html + ack.text + ack.subject).not.toContain("SECRET-TEXT");
    expect((await box()).every((m) => m.status === "sent")).toBe(true);
    const told = await t.db
      .select({ email: schema.users.email })
      .from(schema.staffNotifications)
      .innerJoin(schema.users, eq(schema.users.id, schema.staffNotifications.userId))
      .where(eq(schema.staffNotifications.leadId, lead.id));
    expect(told).toEqual([{ email: "admin@vyora.test" }]);
  });

  it("keeps the lead and retries when the mail service is down, then gives up loudly", async () => {
    let calls = 0;
    setTransportsForTests({
      email: async () => {
        calls++;
        throw new DeliveryError("HTTP 503");
      },
      webhook: null,
    });
    const { result, lead, box } = await enquire();
    expect(result.ok).toBe(true);
    expect((await box()).every((m) => m.status === "pending" && m.attempts === 1)).toBe(true);
    // Not due yet, so nothing is hammered.
    await dispatchOutbox({ leadId: lead.id });
    expect(calls).toBe(2);
    for (let i = 1; i < MAX_ATTEMPTS; i++) {
      await makeDue(lead.id);
      await dispatchOutbox({ leadId: lead.id });
    }
    const dead = await box();
    expect(dead.map((m) => [m.status, m.attempts, m.lastError])).toEqual(
      dead.map(() => ["dead", MAX_ATTEMPTS, "HTTP 503"]),
    );
    const admin = await makeActorOnce("admin2");
    // An administrator can send it again once the service is back.
    setTransportsForTests({ email: async () => "ok", webhook: null });
    await retryDelivery(admin, dead[0]!.id);
    await dispatchOutbox({ leadId: lead.id });
    expect((await box()).find((m) => m.id === dead[0]!.id)?.status).toBe("sent");
    const alerts = await t.db
      .select()
      .from(schema.staffNotifications)
      .where(eq(schema.staffNotifications.type, "delivery.failed"));
    expect(alerts.length).toBeGreaterThan(0);
  });

  it("dead-letters a permanently rejected message at once", async () => {
    setTransportsForTests({
      email: async () => {
        throw new DeliveryError("HTTP 422", true);
      },
      webhook: null,
    });
    const { box } = await enquire();
    expect((await box()).every((m) => m.status === "dead" && m.attempts === 1)).toBe(true);
  });

  it("holds messages untouched while no mail service is connected", async () => {
    setTransportsForTests({ email: null, webhook: null });
    const { lead, box } = await enquire();
    await dispatchOutbox({ leadId: lead.id });
    expect((await box()).every((m) => m.status === "pending" && m.attempts === 0)).toBe(true);
    setTransportsForTests({ email: async () => "ok", webhook: null });
    await dispatchOutbox({ leadId: lead.id });
    expect((await box()).every((m) => m.status === "sent")).toBe(true);
  });

  it("creates one lead for a repeated submission id, even at the same moment", async () => {
    setTransportsForTests({ email: null, webhook: null });
    const body = validEnquiry({
      email: "twice@example.test",
      phone: "9811111111",
      submissionId: crypto.randomUUID(),
    });
    const [a, b] = await Promise.all([
      submitEnquiry(body, { ipHash: "ip-twice" }),
      submitEnquiry(body, { ipHash: "ip-twice" }),
    ]);
    const c = await submitEnquiry(body, { ipHash: "ip-twice" });
    expect([a, b, c].every((r) => r.ok)).toBe(true);
    expect(new Set([a, b, c].map((r) => r.ok && r.reference)).size).toBe(1);
  });

  it("reminds once about a late reply, and stops the clock on contact", async () => {
    setTransportsForTests({ email: null, webhook: null });
    const { lead } = await enquire();
    const admin = await makeActorOnce("admin3");
    await t.db
      .update(schema.leads)
      .set({ slaDueAt: new Date(Date.now() - 60_000) })
      .where(eq(schema.leads.id, lead.id));
    await createReminders();
    expect(await createReminders()).toBe(0);
    const mine = (await myNotifications(admin)).items.filter((x) => x.leadId === lead.id);
    expect(mine.map((x) => x.type)).toEqual(["lead.sla"]);
    expect((await listLeads(admin, { late: true })).items.some((l) => l.id === lead.id)).toBe(true);
    await logContact(admin, lead.id, "call");
    expect((await listLeads(admin, { late: true })).items.some((l) => l.id === lead.id)).toBe(
      false,
    );
    await markNotificationsRead(admin, "all");
    expect((await myNotifications(admin)).unread).toBe(0);
  });

  it("marks a lead read when opened, and notifies whoever it is assigned to", async () => {
    setTransportsForTests({ email: null, webhook: null });
    const { lead } = await enquire();
    const admin = await makeActorOnce("admin4");
    const sales = await makeActorOnce("sales2", "sales_executive");
    expect((await listLeads(admin, { unread: true })).items.some((l) => l.id === lead.id)).toBe(
      true,
    );
    await getLead(admin, lead.id);
    expect((await listLeads(admin, { unread: true })).items.some((l) => l.id === lead.id)).toBe(
      false,
    );
    await updateLead(admin, { id: lead.id, assignedToId: sales.id });
    expect((await myNotifications(sales)).items[0]).toMatchObject({
      type: "lead.assigned",
      leadId: lead.id,
    });
  });
});

describe("export", () => {
  it("needs its own permission and defuses spreadsheet formulas", async () => {
    setTransportsForTests({ email: null, webhook: null });
    await enquire({
      name: '=HYPERLINK("http://x")',
      description: "Twenty characters or more here",
    });
    const admin = await makeActorOnce("admin5");
    const sales = await makeActorOnce("sales3", "sales_executive");
    const { csv, count } = await exportLeads(admin, {});
    expect(count).toBeGreaterThan(0);
    expect(csv).toContain(`"'=HYPERLINK(""http://x"")"`);
    await expect(exportLeads(sales, {})).rejects.toMatchObject({ code: "FORBIDDEN" });
    const log = await t.db
      .select()
      .from(schema.auditLogs)
      .where(eq(schema.auditLogs.action, "lead.exported"));
    expect(log.length).toBe(1);
  });
});

/** Added after the enquiries that count recipients, so it doesn't change who is notified there. */
function makeActorOnce(name: string, role = "admin") {
  return makeActor(t.db, role, `${name}@vyora.test`);
}
