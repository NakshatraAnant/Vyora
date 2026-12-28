/**
 * Lead notifications: transactional outbox, delivery with retries and a dead-letter queue,
 * in-app notifications, reminders. See docs/LEADS.md.
 *
 * Guarantee: rows are inserted in the same transaction as the lead, so a stored enquiry always
 * has its notifications queued, and a failed delivery can never affect the stored enquiry.
 */
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { z } from "zod";
import { briefRows } from "@/lib/brief";
import { hasPermission } from "@/lib/permissions";
import type { Paged } from "@/lib/validation";
import type { Actor } from "../auth/types";
import { db, rowsOf, type Tx } from "../db/client.server";
import {
  consultations,
  leadActivities,
  leads,
  leadStatuses,
  outbox,
  OUTBOX_STATUSES,
  rolePermissions,
  roles,
  sessions,
  staffNotifications,
  users,
} from "../db/schema";
import { configWarnings, env } from "../env.server";
import { audit } from "../lib/audit.server";
import { AppError } from "../lib/errors";
import { log } from "../lib/logger.server";
import { pruneRateLimits } from "../lib/rate-limit.server";
import { DeliveryError, transports } from "../notify/transports.server";
import { KIND_LABEL, type EnquiryKind } from "@/lib/enquiry";
import { renderEmail } from "../notify/templates";
import { getBlock } from "./content.service.server";

/** Wait before attempt 2, 3, … (minutes). After the last one the message is dead-lettered. */
const BACKOFF_MINUTES = [1, 5, 30, 120, 480, 1440];
export const MAX_ATTEMPTS = BACKOFF_MINUTES.length + 1;
const LOCK_SECONDS = 120;
const ACK_TTL_HOURS = 48;

// ───────────── who is told ─────────────

/** Active users who may see every lead. */
export async function leadManagers(tx: Tx | null = null) {
  const rows = await (tx ?? db())
    .selectDistinct({ id: users.id, email: users.email, name: users.name })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .leftJoin(rolePermissions, eq(rolePermissions.roleId, roles.id))
    .where(
      and(
        eq(users.isActive, true),
        or(eq(roles.key, "super_admin"), eq(rolePermissions.permission, "leads.read_all")),
      ),
    );
  return rows;
}

type NewLead = {
  id: string;
  reference: string;
  kind: EnquiryKind;
  email: string;
  city: string;
  assignedToId: string | null;
};

/** Queue everything a new enquiry should trigger. Runs inside the intake transaction. */
export async function enqueueForNewLead(tx: Tx, lead: NewLead) {
  const managers = await leadManagers(tx);
  const [assignee] = lead.assignedToId
    ? await tx
        .select({ id: users.id, email: users.email, name: users.name })
        .from(users)
        .where(eq(users.id, lead.assignedToId))
    : [];
  const configured = env().LEAD_NOTIFY_EMAILS;
  const inboxes = new Set(
    [...(configured.length ? configured : managers.map((m) => m.email)), assignee?.email]
      .filter((e): e is string => !!e)
      .map((e) => e.toLowerCase()),
  );
  const label = KIND_LABEL[lead.kind] ?? "Enquiry";
  const rows: (typeof outbox.$inferInsert)[] = [...inboxes].map((to) => ({
    leadId: lead.id,
    channel: "email" as const,
    kind: "lead.team",
    dedupeKey: `lead:${lead.id}:team:${to}`,
    recipient: to,
    subject: `${label} ${lead.reference}`,
  }));
  rows.push({
    leadId: lead.id,
    channel: "email",
    kind: "lead.acknowledgement",
    dedupeKey: `lead:${lead.id}:ack`,
    recipient: lead.email,
    subject: `Your enquiry ${lead.reference}`,
    expiresAt: new Date(Date.now() + ACK_TTL_HOURS * 3600_000),
  });
  if (env().CRM_WEBHOOK_URL)
    rows.push({
      leadId: lead.id,
      channel: "webhook",
      kind: "lead.created",
      dedupeKey: `lead:${lead.id}:crm:created`,
      recipient: "crm",
      subject: `lead.created ${lead.reference}`,
    });
  await tx.insert(outbox).values(rows).onConflictDoNothing({ target: outbox.dedupeKey });

  const people = new Map([...managers, ...(assignee ? [assignee] : [])].map((p) => [p.id, p]));
  if (people.size)
    await tx
      .insert(staffNotifications)
      .values(
        [...people.keys()].map((userId) => ({
          userId,
          leadId: lead.id,
          type: "lead.new",
          title: `New ${label.toLowerCase()} from ${lead.city || "the website"}`,
          body: lead.reference,
          dedupeKey: `lead:${lead.id}:new`,
        })),
      )
      .onConflictDoNothing();
}

export async function notifyAssigned(
  tx: Tx,
  lead: { id: string; reference: string },
  userId: string,
) {
  const [u] = await tx
    .select({ email: users.email })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.isActive, true)));
  if (!u) return;
  const key = `lead:${lead.id}:assigned:${userId}:${Date.now()}`;
  await tx.insert(staffNotifications).values({
    userId,
    leadId: lead.id,
    type: "lead.assigned",
    title: "A lead was assigned to you",
    body: lead.reference,
    dedupeKey: key,
  });
  await tx.insert(outbox).values({
    leadId: lead.id,
    channel: "email",
    kind: "lead.assigned",
    dedupeKey: key,
    recipient: u.email,
    subject: `Assigned to you: ${lead.reference}`,
  });
}

// ───────────── delivery ─────────────

type OutboxRow = typeof outbox.$inferSelect;
type Outcome = { skip: string } | { providerId: string | null };

async function deliver(row: OutboxRow): Promise<Outcome> {
  if (row.expiresAt && row.expiresAt < new Date()) return { skip: "Expired before delivery" };
  const t = transports();
  const [found] = row.leadId
    ? await db()
        .select({ lead: leads, status: leadStatuses.label })
        .from(leads)
        .innerJoin(leadStatuses, eq(leadStatuses.id, leads.statusId))
        .where(eq(leads.id, row.leadId))
    : [];
  if (!found || found.lead.deletedAt) return { skip: "The lead was deleted" };
  const l = found.lead;

  if (row.channel === "webhook") {
    const body = {
      event: row.kind,
      id: row.id,
      occurredAt: row.createdAt.toISOString(),
      lead: {
        reference: l.reference,
        kind: l.kind,
        name: l.name,
        email: l.email,
        phone: l.phone,
        city: l.city,
        projectType: l.projectType,
        propertyType: l.propertyType,
        areaSqft: l.areaSqft,
        budget: l.budget,
        timeline: l.timeline,
        description: l.description,
        source: l.source,
        contactPreference: l.contactPreference,
        qualification: l.qualification,
        brief: l.brief,
        submittedAt: l.submittedAt.toISOString(),
      },
    };
    return { providerId: await t.webhook!(body, row.id) };
  }

  let content: ReturnType<typeof renderEmail>;
  let replyTo: string | undefined;
  let subject = row.subject;
  if (row.kind === "lead.acknowledgement") {
    const cfg = await getBlock("site.leads");
    subject = `${cfg.ackSubject} (${l.reference})`;
    // Nothing the sender typed is echoed back, so the form cannot be used to relay messages.
    content = renderEmail({
      heading: cfg.ackHeading,
      paragraphs: cfg.ackBody.split(/\n{2,}/).filter(Boolean),
      rows: [
        { label: "Your reference", value: l.reference },
        { label: "Received", value: KIND_LABEL[l.kind] ?? "Enquiry" },
      ],
      footer:
        "You are receiving this because this address was entered on the VYORA website. If that wasn't you, you can ignore this message.",
    });
  } else {
    replyTo = l.email || undefined;
    const [c] = await db()
      .select()
      .from(consultations)
      .where(eq(consultations.leadId, l.id))
      .orderBy(desc(consultations.createdAt))
      .limit(1);
    content = renderEmail({
      heading:
        row.kind === "lead.assigned"
          ? `${l.name} is now yours`
          : `${KIND_LABEL[l.kind] ?? "Enquiry"} from ${l.name}`,
      paragraphs: [
        l.slaDueAt
          ? `Respond by ${l.slaDueAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })} IST.`
          : "",
        l.description,
      ].filter(Boolean),
      rows: [
        { label: "Reference", value: l.reference },
        { label: "Email", value: l.email },
        { label: "Phone", value: l.phone },
        { label: "Prefers", value: l.contactPreference },
        { label: "City", value: l.city },
        { label: "Project", value: [l.projectType, l.propertyType].filter(Boolean).join(" · ") },
        { label: "Area", value: l.areaSqft ? `${l.areaSqft.toLocaleString("en-IN")} sq ft` : "" },
        { label: "Budget", value: l.budget },
        { label: "Timeline", value: l.timeline },
        ...(c
          ? [
              { label: "Preferred dates", value: c.preferredDates.join(", ") },
              { label: "Time of day", value: c.timeWindow },
              { label: "Meeting", value: [c.mode, c.location].filter(Boolean).join(" · ") },
            ]
          : []),
        ...briefRows(l.brief),
      ],
      action: { label: "Open in VYORA admin", url: `${env().SITE_URL}/admin/leads/${l.id}` },
      footer: "This message contains personal data. Please don't forward it outside the team.",
    });
  }
  return {
    providerId: await t.email!({
      to: row.recipient,
      subject: subject.replace(/[\r\n]+/g, " "),
      ...content,
      replyTo,
      idempotencyKey: row.id,
    }),
  };
}

/**
 * Send what is due. Safe to run concurrently: rows are claimed with SKIP LOCKED and a lease.
 * Channels that are not configured are never claimed, so nothing burns its retries waiting for
 * an API key.
 */
export async function dispatchOutbox(
  opts: { leadId?: string; limit?: number; budgetMs?: number } = {},
) {
  const t = transports();
  const channels = (["email", "webhook"] as const).filter((c) => t[c]);
  const result = { sent: 0, retried: 0, dead: 0, skipped: 0 };
  if (!channels.length) return result;
  const deadline = Date.now() + (opts.budgetMs ?? 20_000);
  let left = opts.limit ?? 25;
  while (left-- > 0 && Date.now() < deadline) {
    const claimed = await db().execute(sql`
      UPDATE outbox SET status = 'sending', attempts = attempts + 1,
        locked_until = now() + make_interval(secs => ${LOCK_SECONDS}), updated_at = now()
      WHERE id = (
        SELECT id FROM outbox
        WHERE ((status = 'pending' AND next_attempt_at <= now())
            OR (status = 'sending' AND locked_until < now()))
          AND channel IN (${sql.join(
            channels.map((c) => sql`${c}`),
            sql`, `,
          )})
          ${opts.leadId ? sql`AND lead_id = ${opts.leadId}` : sql``}
        ORDER BY next_attempt_at LIMIT 1 FOR UPDATE SKIP LOCKED)
      RETURNING id`);
    const id = rowsOf<{ id: string }>(claimed)[0]?.id;
    if (!id) break;
    const [row] = await db().select().from(outbox).where(eq(outbox.id, id));
    if (!row) continue;
    const finish = (set: Partial<typeof outbox.$inferInsert>) =>
      db()
        .update(outbox)
        .set({ ...set, lockedUntil: null, updatedAt: new Date() })
        .where(eq(outbox.id, id));
    try {
      const r = await deliver(row);
      if ("skip" in r) {
        await finish({ status: "skipped", lastError: r.skip });
        result.skipped++;
      } else {
        await finish({
          status: "sent",
          sentAt: new Date(),
          providerId: r.providerId,
          lastError: "",
        });
        result.sent++;
      }
    } catch (e) {
      const message = (e instanceof Error ? e.message : "Unknown error").slice(0, 500);
      const dead = (e instanceof DeliveryError && e.permanent) || row.attempts >= MAX_ATTEMPTS;
      if (dead) {
        await finish({ status: "dead", lastError: message });
        result.dead++;
        log.error("outbox.dead", { id, kind: row.kind, attempts: row.attempts, reason: message });
        await alertDeadLetter(row).catch((error) => log.error("outbox.alert_failed", { error }));
      } else {
        const wait = BACKOFF_MINUTES[row.attempts - 1] ?? 1440;
        await finish({
          status: "pending",
          lastError: message,
          nextAttemptAt: new Date(Date.now() + wait * 60_000),
        });
        result.retried++;
        log.warn("outbox.retry", { id, kind: row.kind, attempt: row.attempts, reason: message });
      }
    }
  }
  return result;
}

/** Tell the managers in the admin when a message could not be delivered. */
async function alertDeadLetter(row: OutboxRow) {
  const managers = await leadManagers();
  if (managers.length)
    await db()
      .insert(staffNotifications)
      .values(
        managers.map((m) => ({
          userId: m.id,
          leadId: row.leadId,
          type: "delivery.failed",
          title:
            row.kind === "lead.acknowledgement"
              ? "A customer acknowledgement could not be delivered"
              : "A lead notification could not be delivered",
          body: row.subject,
          dedupeKey: `outbox:${row.id}:dead`,
        })),
      )
      .onConflictDoNothing();
}

// ───────────── reminders & housekeeping ─────────────

/** Follow-ups that have come due and leads past their response target. */
export async function createReminders(now = new Date()) {
  const open = and(isNull(leads.deletedAt), eq(leadStatuses.isClosed, false));
  const cols = {
    id: leads.id,
    reference: leads.reference,
    assignedToId: leads.assignedToId,
    due: leads.nextFollowUpAt,
    sla: leads.slaDueAt,
  };
  const [due, late, managers] = await Promise.all([
    db()
      .select(cols)
      .from(leads)
      .innerJoin(leadStatuses, eq(leadStatuses.id, leads.statusId))
      .where(and(open, isNotNull(leads.nextFollowUpAt), lt(leads.nextFollowUpAt, now)))
      .orderBy(desc(leads.nextFollowUpAt))
      .limit(200),
    db()
      .select(cols)
      .from(leads)
      .innerJoin(leadStatuses, eq(leadStatuses.id, leads.statusId))
      .where(
        and(open, isNull(leads.firstContactedAt), lt(leads.slaDueAt, now), eq(leads.isSpam, false)),
      )
      .orderBy(desc(leads.slaDueAt))
      .limit(200),
    leadManagers(),
  ]);
  const to = (assigned: string | null) => (assigned ? [assigned] : managers.map((m) => m.id));
  const values = [
    ...due.flatMap((l) =>
      to(l.assignedToId).map((userId) => ({
        userId,
        leadId: l.id,
        type: "lead.follow_up",
        title: "Follow-up due",
        body: l.reference,
        dedupeKey: `lead:${l.id}:follow-up:${l.due!.toISOString()}`,
      })),
    ),
    ...late.flatMap((l) =>
      [...new Set([...to(l.assignedToId), ...managers.map((m) => m.id)])].map((userId) => ({
        userId,
        leadId: l.id,
        type: "lead.sla",
        title: "Response target missed",
        body: l.reference,
        dedupeKey: `lead:${l.id}:sla`,
      })),
    ),
  ];
  if (!values.length) return 0;
  const made = await db()
    .insert(staffNotifications)
    .values(values)
    .onConflictDoNothing()
    .returning({ id: staffNotifications.id });
  return made.length;
}

/** One maintenance pass: run every few minutes by a scheduler, and now and then by admin use. */
export async function tick() {
  const delivery = await dispatchOutbox();
  const reminders = await createReminders();
  await pruneRateLimits();
  await db().delete(sessions).where(lt(sessions.expiresAt, new Date()));
  await db()
    .delete(staffNotifications)
    .where(
      and(
        isNotNull(staffNotifications.readAt),
        lt(staffNotifications.createdAt, new Date(Date.now() - 90 * 86400_000)),
      ),
    );
  return { ...delivery, reminders };
}

let lastOpportunistic = 0;
/** While someone has the admin open, keep the queue moving even without a scheduler. */
export async function opportunisticTick() {
  if (Date.now() - lastOpportunistic < 60_000) return;
  lastOpportunistic = Date.now();
  try {
    await dispatchOutbox({ limit: 5, budgetMs: 3000 });
    await createReminders();
  } catch (error) {
    log.error("outbox.opportunistic_failed", { error });
  }
}

// ───────────── in-app inbox ─────────────

export async function myNotifications(actor: Actor) {
  const [items, [unread]] = await Promise.all([
    db()
      .select()
      .from(staffNotifications)
      .where(eq(staffNotifications.userId, actor.id))
      .orderBy(desc(staffNotifications.createdAt))
      .limit(30),
    db()
      .select({ n: count() })
      .from(staffNotifications)
      .where(and(eq(staffNotifications.userId, actor.id), isNull(staffNotifications.readAt))),
  ]);
  return {
    unread: unread?.n ?? 0,
    items: items.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      body: n.body,
      leadId: n.leadId,
      read: !!n.readAt,
      createdAt: n.createdAt.toISOString(),
    })),
  };
}

export async function markNotificationsRead(actor: Actor, ids: string[] | "all") {
  await db()
    .update(staffNotifications)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(staffNotifications.userId, actor.id),
        isNull(staffNotifications.readAt),
        ids === "all" ? undefined : inArray(staffNotifications.id, ids),
      ),
    );
}

// ───────────── delivery log (admin) ─────────────

export const deliveryQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  status: z.enum(OUTBOX_STATUSES).optional(),
});

const toDelivery = (r: OutboxRow) => ({
  id: r.id,
  leadId: r.leadId,
  channel: r.channel,
  kind: r.kind,
  recipient: r.recipient,
  subject: r.subject,
  status: r.status,
  attempts: r.attempts,
  lastError: r.lastError,
  nextAttemptAt: r.status === "pending" ? r.nextAttemptAt.toISOString() : null,
  sentAt: r.sentAt?.toISOString() ?? null,
  createdAt: r.createdAt.toISOString(),
});
export type Delivery = ReturnType<typeof toDelivery>;

export async function listDeliveries(
  q: z.output<typeof deliveryQuery>,
): Promise<
  Paged<Delivery> & { counts: Record<string, number>; warnings: string[]; emailConnected: boolean }
> {
  const pageSize = 30;
  const where = q.status ? eq(outbox.status, q.status) : undefined;
  const [rows, [total], counts] = await Promise.all([
    db()
      .select()
      .from(outbox)
      .where(where)
      .orderBy(desc(outbox.createdAt))
      .limit(pageSize)
      .offset((q.page - 1) * pageSize),
    db().select({ n: count() }).from(outbox).where(where),
    db().select({ s: outbox.status, n: count() }).from(outbox).groupBy(outbox.status),
  ]);
  return {
    items: rows.map(toDelivery),
    total: total?.n ?? 0,
    page: q.page,
    pageSize,
    counts: Object.fromEntries(counts.map((c) => [c.s, Number(c.n)])),
    warnings: configWarnings(),
    emailConnected: !!transports().email,
  };
}

export async function deliveriesForLead(leadId: string) {
  const rows = await db()
    .select()
    .from(outbox)
    .where(eq(outbox.leadId, leadId))
    .orderBy(asc(outbox.createdAt));
  return rows.map(toDelivery);
}

/** Put a dead or skipped message back in the queue with a fresh set of attempts. */
export async function retryDelivery(actor: Actor, id: string) {
  if (!hasPermission(actor.permissions, "leads.read_all"))
    throw new AppError("FORBIDDEN", "Only lead managers can resend notifications.");
  const [row] = await db()
    .update(outbox)
    .set({
      status: "pending",
      attempts: 0,
      nextAttemptAt: new Date(),
      expiresAt: null,
      updatedAt: new Date(),
    })
    .where(and(eq(outbox.id, id), inArray(outbox.status, ["dead", "skipped", "pending"])))
    .returning();
  if (!row) throw new AppError("NOT_FOUND", "That message is not waiting to be resent.");
  if (row.leadId)
    await db()
      .insert(leadActivities)
      .values({ leadId: row.leadId, actorId: actor.id, type: "notification_resent" });
  await audit(actor, {
    action: "notification.resent",
    entityType: "outbox",
    entityId: id,
    summary: row.subject,
  });
  return dispatchOutbox({
    limit: 5,
    budgetMs: 8000,
    ...(row.leadId ? { leadId: row.leadId } : {}),
  });
}
