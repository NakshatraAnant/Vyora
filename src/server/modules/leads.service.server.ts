/**
 * Lead & enquiry management: public intake (validation, spam controls, duplicate
 * flagging), pipeline updates, notes, follow-ups, assignment, activity history.
 *
 * Access rule: `leads.read_all` sees everything; `leads.read_assigned` sees only
 * leads assigned to the actor. Writes additionally need `leads.write`.
 */
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lt,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { z } from "zod";
import { enquirySubmission, phoneDigits, type EnquiryResult, type Errors } from "@/lib/enquiry";
import { hasPermission } from "@/lib/permissions";
import type { Paged } from "@/lib/validation";
import { db, rowsOf } from "../db/client.server";
import {
  leadActivities,
  leadNotes,
  leadStatuses,
  leads,
  LEAD_PRIORITIES,
  LEAD_SOURCES,
  rolePermissions,
  roles,
  users,
} from "../db/schema";
import type { Actor } from "../auth/types";
import { audit } from "../lib/audit.server";
import { AppError, forbidden } from "../lib/errors";
import { log } from "../lib/logger.server";
import { hitRateLimit } from "../lib/rate-limit.server";
import { getBlock } from "./content.service.server";

export const LOST_REASONS = [
  "Budget mismatch",
  "Timeline mismatch",
  "Chose another firm",
  "Outside service area",
  "Scope not offered",
  "No response",
  "Duplicate enquiry",
  "Other",
] as const;

export const normalizeEmail = (e: string) => e.trim().toLowerCase();
/** Compare on the last 10 digits so "+91 98765 43210" and "098765 43210" match. */
export const normalizePhone = (p: string) => phoneDigits(p).slice(-10);

async function defaultStatusId(): Promise<string> {
  const [s] = await db()
    .select({ id: leadStatuses.id })
    .from(leadStatuses)
    .where(and(eq(leadStatuses.isDefault, true), eq(leadStatuses.isActive, true)))
    .limit(1);
  if (s) return s.id;
  const [any] = await db()
    .select({ id: leadStatuses.id })
    .from(leadStatuses)
    .orderBy(asc(leadStatuses.sortOrder))
    .limit(1);
  if (!any) throw new Error("No lead statuses configured — run the seed.");
  return any.id;
}

async function nextReference(): Promise<string> {
  const r = await db().execute(sql`SELECT nextval('lead_reference_seq') AS n`);
  const n = Number(rowsOf<{ n: string | number }>(r)[0]?.n ?? 0);
  return `VY-${new Date().getUTCFullYear()}-${String(n).padStart(5, "0")}`;
}

/** Most recent earlier lead with the same email or phone (never merged automatically). */
export async function findPossibleDuplicate(emailN: string, phoneN: string, excludeId?: string) {
  const [m] = await db()
    .select({ id: leads.id, reference: leads.reference })
    .from(leads)
    .where(
      and(
        isNull(leads.deletedAt),
        or(
          eq(leads.emailNormalized, emailN),
          phoneN.length >= 7 ? eq(leads.phoneNormalized, phoneN) : undefined,
        ),
        excludeId ? ne(leads.id, excludeId) : undefined,
      ),
    )
    .orderBy(desc(leads.submittedAt))
    .limit(1);
  return m ?? null;
}

export type IntakeMeta = { ipHash: string | null };

/** Public enquiry intake. Returns a result object (never throws validation errors at the visitor). */
export async function submitEnquiry(raw: unknown, meta: IntakeMeta): Promise<EnquiryResult> {
  const parsed = enquirySubmission.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0] ?? "_")] ??= i.message;
    return { ok: false, message: "Please check the highlighted fields.", fieldErrors };
  }
  const d = parsed.data;

  // Spam controls: honeypot and implausibly fast submissions get a fake success (don't teach bots).
  if (d.website || (d.elapsedMs !== undefined && d.elapsedMs < 2500)) {
    log.warn("enquiry.spam_suspected", { honeypot: !!d.website, elapsedMs: d.elapsedMs });
    return { ok: true, reference: "VY-RECEIVED" };
  }
  const ipKey = meta.ipHash ?? "unknown";
  const [byIp, byEmail] = await Promise.all([
    hitRateLimit(`enquiry:ip:${ipKey}`, 5, 3600),
    hitRateLimit(`enquiry:email:${normalizeEmail(d.email)}`, 3, 86400),
  ]);
  if (!byIp.allowed || !byEmail.allowed) {
    return {
      ok: false,
      message:
        "We have already received several enquiries from you recently. Our team will be in touch — or try again later.",
    };
  }

  const options = await getBlock("site.enquiry");
  const fieldErrors: Errors = {};
  if (!options.projectTypes.includes(d.projectType))
    fieldErrors.projectType = "Please choose a project type.";
  if (!options.propertyTypes.includes(d.propertyType))
    fieldErrors.propertyType = "Please choose a property type.";
  if (!options.budgets.includes(d.budget)) fieldErrors.budget = "Please choose a budget range.";
  if (!options.timelines.includes(d.timeline)) fieldErrors.timeline = "Please choose a timeline.";
  if (Object.keys(fieldErrors).length)
    return { ok: false, message: "Please check the highlighted fields.", fieldErrors };

  const emailN = normalizeEmail(d.email);
  const phoneN = normalizePhone(d.phone);
  const dup = await findPossibleDuplicate(emailN, phoneN);
  const area = d.area ? Number(d.area.replace(/[,\s]/g, "")) : null;
  const reference = await nextReference();
  const statusId = await defaultStatusId();

  const lead = await db().transaction(async (tx) => {
    const [row] = await tx
      .insert(leads)
      .values({
        reference,
        name: d.name,
        email: d.email.trim(),
        emailNormalized: emailN,
        phone: d.phone.trim(),
        phoneNormalized: phoneN,
        city: d.city,
        projectType: d.projectType,
        propertyType: d.propertyType,
        areaSqft: area,
        budget: d.budget,
        timeline: d.timeline,
        description: d.description,
        source: "website",
        sourceDetail: d.sourcePath.slice(0, 200),
        statusId,
        priority: "normal",
        possibleDuplicateOfId: dup?.id ?? null,
        consentAt: new Date(),
        ipHash: meta.ipHash,
      })
      .returning({ id: leads.id });
    await tx
      .insert(leadActivities)
      .values({ leadId: row!.id, type: "created", toValue: "website" });
    if (dup)
      await tx
        .insert(leadActivities)
        .values({ leadId: row!.id, type: "duplicate_flagged", toValue: dup.reference });
    return row!;
  });
  log.info("enquiry.received", { leadId: lead.id, reference, duplicate: !!dup });
  return { ok: true, reference };
}

// ───────────── visibility ─────────────

function visibilityFilter(actor: Actor): SQL | undefined {
  if (hasPermission(actor.permissions, "leads.read_all")) return undefined;
  if (hasPermission(actor.permissions, "leads.read_assigned"))
    return eq(leads.assignedToId, actor.id);
  throw forbidden();
}

async function loadVisibleLead(actor: Actor, id: string) {
  const [row] = await db()
    .select()
    .from(leads)
    .where(and(eq(leads.id, id), isNull(leads.deletedAt), visibilityFilter(actor)))
    .limit(1);
  if (!row) throw new AppError("NOT_FOUND", "Lead not found.");
  return row;
}

// ───────────── listing ─────────────

export const leadListQuery = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(25),
  q: z.string().trim().max(120).optional(),
  statusId: z.string().uuid().optional(),
  priority: z.enum(LEAD_PRIORITIES).optional(),
  source: z.enum(LEAD_SOURCES).optional(),
  assigned: z.union([z.literal("me"), z.literal("unassigned"), z.string().uuid()]).optional(),
  followUp: z.enum(["overdue", "today", "upcoming"]).optional(),
  duplicates: z.coerce.boolean().optional(),
  open: z.coerce.boolean().optional(),
  sort: z.enum(["newest", "oldest", "follow_up"]).default("newest"),
});
export type LeadListQuery = z.input<typeof leadListQuery>;

export type LeadRow = {
  id: string;
  reference: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  projectType: string;
  budget: string;
  status: { id: string; label: string; isClosed: boolean; isWon: boolean };
  priority: (typeof LEAD_PRIORITIES)[number];
  assignee: { id: string; name: string } | null;
  nextFollowUpAt: string | null;
  possibleDuplicate: boolean;
  submittedAt: string;
};

function startOfDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export async function listLeads(actor: Actor, input: LeadListQuery): Promise<Paged<LeadRow>> {
  const q = leadListQuery.parse(input);
  const now = new Date();
  const today = startOfDay(now);
  const tomorrow = new Date(today.getTime() + 86400_000);
  const term = q.q ? `%${q.q.replace(/[%_]/g, "")}%` : undefined;
  const where = and(
    isNull(leads.deletedAt),
    visibilityFilter(actor),
    term
      ? or(
          ilike(leads.name, term),
          ilike(leads.email, term),
          ilike(leads.phone, term),
          ilike(leads.reference, term),
          ilike(leads.city, term),
        )
      : undefined,
    q.statusId ? eq(leads.statusId, q.statusId) : undefined,
    q.priority ? eq(leads.priority, q.priority) : undefined,
    q.source ? eq(leads.source, q.source) : undefined,
    q.assigned === "me"
      ? eq(leads.assignedToId, actor.id)
      : q.assigned === "unassigned"
        ? isNull(leads.assignedToId)
        : q.assigned
          ? eq(leads.assignedToId, q.assigned)
          : undefined,
    q.followUp === "overdue" ? lt(leads.nextFollowUpAt, now) : undefined,
    q.followUp === "today"
      ? and(gte(leads.nextFollowUpAt, today), lt(leads.nextFollowUpAt, tomorrow))
      : undefined,
    q.followUp === "upcoming" ? gte(leads.nextFollowUpAt, now) : undefined,
    q.duplicates ? isNotNull(leads.possibleDuplicateOfId) : undefined,
    q.open ? eq(leadStatuses.isClosed, false) : undefined,
  );
  const order =
    q.sort === "oldest"
      ? [asc(leads.submittedAt)]
      : q.sort === "follow_up"
        ? [sql`${leads.nextFollowUpAt} ASC NULLS LAST`, desc(leads.submittedAt)]
        : [desc(leads.submittedAt)];
  const [rows, [total]] = await Promise.all([
    db()
      .select({ lead: leads, status: leadStatuses, assigneeName: users.name })
      .from(leads)
      .innerJoin(leadStatuses, eq(leadStatuses.id, leads.statusId))
      .leftJoin(users, eq(users.id, leads.assignedToId))
      .where(where)
      .orderBy(...order)
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize),
    db()
      .select({ n: count() })
      .from(leads)
      .innerJoin(leadStatuses, eq(leadStatuses.id, leads.statusId))
      .where(where),
  ]);
  return {
    items: rows.map(({ lead: l, status: s, assigneeName }) => ({
      id: l.id,
      reference: l.reference,
      name: l.name,
      email: l.email,
      phone: l.phone,
      city: l.city,
      projectType: l.projectType,
      budget: l.budget,
      status: { id: s.id, label: s.label, isClosed: s.isClosed, isWon: s.isWon },
      priority: l.priority,
      assignee: l.assignedToId && assigneeName ? { id: l.assignedToId, name: assigneeName } : null,
      nextFollowUpAt: l.nextFollowUpAt?.toISOString() ?? null,
      possibleDuplicate: !!l.possibleDuplicateOfId,
      submittedAt: l.submittedAt.toISOString(),
    })),
    total: total?.n ?? 0,
    page: q.page,
    pageSize: q.pageSize,
  };
}

// ───────────── detail ─────────────

export async function getLead(actor: Actor, id: string) {
  const l = await loadVisibleLead(actor, id);
  const [status] = await db().select().from(leadStatuses).where(eq(leadStatuses.id, l.statusId));
  const [assignee] = l.assignedToId
    ? await db()
        .select({ id: users.id, name: users.name })
        .from(users)
        .where(eq(users.id, l.assignedToId))
    : [];
  const notes = await db()
    .select({
      id: leadNotes.id,
      body: leadNotes.body,
      createdAt: leadNotes.createdAt,
      author: users.name,
    })
    .from(leadNotes)
    .leftJoin(users, eq(users.id, leadNotes.authorId))
    .where(eq(leadNotes.leadId, id))
    .orderBy(desc(leadNotes.createdAt));
  const activity = await db()
    .select({
      id: leadActivities.id,
      type: leadActivities.type,
      fromValue: leadActivities.fromValue,
      toValue: leadActivities.toValue,
      createdAt: leadActivities.createdAt,
      actor: users.name,
    })
    .from(leadActivities)
    .leftJoin(users, eq(users.id, leadActivities.actorId))
    .where(eq(leadActivities.leadId, id))
    .orderBy(desc(leadActivities.createdAt))
    .limit(200);
  const duplicateOf = l.possibleDuplicateOfId
    ? ((
        await db()
          .select({
            id: leads.id,
            reference: leads.reference,
            name: leads.name,
            submittedAt: leads.submittedAt,
          })
          .from(leads)
          .where(eq(leads.id, l.possibleDuplicateOfId))
      )[0] ?? null)
    : null;
  const laterDuplicates = await db()
    .select({
      id: leads.id,
      reference: leads.reference,
      name: leads.name,
      submittedAt: leads.submittedAt,
    })
    .from(leads)
    .where(and(eq(leads.possibleDuplicateOfId, id), isNull(leads.deletedAt)));
  const { ipHash: _ip, emailNormalized: _e, phoneNormalized: _p, ...lead } = l;
  return {
    lead: {
      ...lead,
      submittedAt: l.submittedAt.toISOString(),
      createdAt: l.createdAt.toISOString(),
      updatedAt: l.updatedAt.toISOString(),
      nextFollowUpAt: l.nextFollowUpAt?.toISOString() ?? null,
      firstContactedAt: l.firstContactedAt?.toISOString() ?? null,
      consentAt: l.consentAt?.toISOString() ?? null,
      deletedAt: null,
    },
    status: status!,
    assignee: assignee ?? null,
    notes: notes.map((n) => ({ ...n, createdAt: n.createdAt.toISOString() })),
    activity: activity.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() })),
    duplicateOf: duplicateOf
      ? { ...duplicateOf, submittedAt: duplicateOf.submittedAt.toISOString() }
      : null,
    laterDuplicates: laterDuplicates.map((d) => ({
      ...d,
      submittedAt: d.submittedAt.toISOString(),
    })),
  };
}

// ───────────── updates ─────────────

export const leadUpdateInput = z
  .object({
    id: z.string().uuid(),
    statusId: z.string().uuid().optional(),
    priority: z.enum(LEAD_PRIORITIES).optional(),
    score: z.enum(["A", "B", "C"]).nullable().optional(),
    assignedToId: z.string().uuid().nullable().optional(),
    nextFollowUpAt: z.string().datetime({ offset: true }).nullable().optional(),
    lostReason: z.string().trim().max(300).optional(),
  })
  .strict();

export async function updateLead(actor: Actor, input: z.input<typeof leadUpdateInput>) {
  const d = leadUpdateInput.parse(input);
  if (!hasPermission(actor.permissions, "leads.write")) throw forbidden();
  const lead = await loadVisibleLead(actor, d.id);
  const set: Partial<typeof leads.$inferInsert> = {};
  const acts: { type: string; fromValue: string | null; toValue: string | null }[] = [];

  if (d.statusId && d.statusId !== lead.statusId) {
    const sts = await db()
      .select()
      .from(leadStatuses)
      .where(inArray(leadStatuses.id, [d.statusId, lead.statusId]));
    const to = sts.find((s) => s.id === d.statusId);
    const from = sts.find((s) => s.id === lead.statusId);
    if (!to || !to.isActive)
      throw new AppError("VALIDATION", "Choose a valid status.", { statusId: "Invalid status" });
    const reason = (d.lostReason ?? lead.lostReason).trim();
    if (to.isClosed && !to.isWon && !reason)
      throw new AppError("VALIDATION", "Record a reason when marking a lead as lost.", {
        lostReason: "Required for lost leads",
      });
    set.statusId = to.id;
    if (to.isClosed && !to.isWon) set.lostReason = reason;
    if (!lead.firstContactedAt && !to.isDefault) set.firstContactedAt = new Date();
    acts.push({ type: "status_changed", fromValue: from?.label ?? null, toValue: to.label });
  }
  if (
    d.lostReason !== undefined &&
    d.lostReason !== lead.lostReason &&
    set.lostReason === undefined
  )
    set.lostReason = d.lostReason;
  if (d.priority && d.priority !== lead.priority) {
    set.priority = d.priority;
    acts.push({ type: "priority_changed", fromValue: lead.priority, toValue: d.priority });
  }
  if (d.score !== undefined && d.score !== lead.score) {
    set.score = d.score;
    acts.push({ type: "score_changed", fromValue: lead.score, toValue: d.score });
  }
  if (d.nextFollowUpAt !== undefined) {
    const next = d.nextFollowUpAt ? new Date(d.nextFollowUpAt) : null;
    if ((next?.getTime() ?? null) !== (lead.nextFollowUpAt?.getTime() ?? null)) {
      set.nextFollowUpAt = next;
      acts.push({
        type: "follow_up_set",
        fromValue: lead.nextFollowUpAt?.toISOString() ?? null,
        toValue: next?.toISOString() ?? null,
      });
    }
  }
  if (d.assignedToId !== undefined && d.assignedToId !== lead.assignedToId) {
    if (!hasPermission(actor.permissions, "leads.assign")) throw forbidden();
    let toName: string | null = null;
    if (d.assignedToId) {
      const opts = await assignableUsers();
      const u = opts.find((o) => o.id === d.assignedToId);
      if (!u)
        throw new AppError("VALIDATION", "That person cannot be assigned leads.", {
          assignedToId: "Not assignable",
        });
      toName = u.name;
    }
    const [fromU] = lead.assignedToId
      ? await db().select({ name: users.name }).from(users).where(eq(users.id, lead.assignedToId))
      : [];
    set.assignedToId = d.assignedToId;
    acts.push({ type: "assigned", fromValue: fromU?.name ?? null, toValue: toName });
  }
  if (!Object.keys(set).length) return { changed: false };
  await db().transaction(async (tx) => {
    await tx
      .update(leads)
      .set({ ...set, updatedAt: new Date() })
      .where(eq(leads.id, lead.id));
    if (acts.length)
      await tx
        .insert(leadActivities)
        .values(acts.map((a) => ({ ...a, leadId: lead.id, actorId: actor.id })));
    await audit(
      actor,
      {
        action: "lead.updated",
        entityType: "lead",
        entityId: lead.id,
        summary: `${lead.reference}: ${acts.map((a) => a.type).join(", ") || "updated"}`,
        metadata: Object.fromEntries(
          acts.map((a) => [a.type, { from: a.fromValue, to: a.toValue }]),
        ),
      },
      tx,
    );
  });
  return { changed: true };
}

export async function addLeadNote(actor: Actor, leadId: string, body: string) {
  if (!hasPermission(actor.permissions, "leads.write")) throw forbidden();
  const text = body.trim();
  if (text.length < 1 || text.length > 5000)
    throw new AppError("VALIDATION", "Notes must be 1–5,000 characters.", {
      body: "1–5,000 characters",
    });
  const lead = await loadVisibleLead(actor, leadId);
  await db().transaction(async (tx) => {
    await tx.insert(leadNotes).values({ leadId: lead.id, authorId: actor.id, body: text });
    await tx
      .insert(leadActivities)
      .values({ leadId: lead.id, actorId: actor.id, type: "note_added" });
    if (!lead.firstContactedAt)
      await tx.update(leads).set({ firstContactedAt: new Date() }).where(eq(leads.id, lead.id));
  });
  await audit(actor, {
    action: "lead.note_added",
    entityType: "lead",
    entityId: lead.id,
    summary: lead.reference,
  });
}

export async function clearDuplicateFlag(actor: Actor, leadId: string) {
  if (!hasPermission(actor.permissions, "leads.write")) throw forbidden();
  const lead = await loadVisibleLead(actor, leadId);
  if (!lead.possibleDuplicateOfId) return;
  await db()
    .update(leads)
    .set({ possibleDuplicateOfId: null, updatedAt: new Date() })
    .where(eq(leads.id, lead.id));
  await db()
    .insert(leadActivities)
    .values({ leadId: lead.id, actorId: actor.id, type: "duplicate_cleared" });
  await audit(actor, {
    action: "lead.duplicate_cleared",
    entityType: "lead",
    entityId: lead.id,
    summary: lead.reference,
  });
}

export async function deleteLead(actor: Actor, leadId: string) {
  if (!hasPermission(actor.permissions, "leads.delete")) throw forbidden();
  const lead = await loadVisibleLead(actor, leadId);
  await db().update(leads).set({ deletedAt: new Date() }).where(eq(leads.id, lead.id));
  await audit(actor, {
    action: "lead.deleted",
    entityType: "lead",
    entityId: lead.id,
    summary: lead.reference,
  });
}

/** Manually logged lead (phone call, referral, walk-in). */
export const manualLeadInput = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.union([z.literal(""), z.string().trim().email().max(200)]).default(""),
  phone: z.string().trim().max(30).default(""),
  city: z.string().trim().min(1).max(80),
  projectType: z.string().trim().max(80).default(""),
  budget: z.string().trim().max(80).default(""),
  description: z.string().trim().max(4000).default(""),
  source: z.enum(LEAD_SOURCES),
});

export async function createManualLead(actor: Actor, input: z.input<typeof manualLeadInput>) {
  if (!hasPermission(actor.permissions, "leads.write")) throw forbidden();
  const d = manualLeadInput.parse(input);
  if (!d.email && phoneDigits(d.phone).length < 7)
    throw new AppError("VALIDATION", "Provide an email or a phone number.", {
      email: "Email or phone required",
    });
  const emailN = d.email ? normalizeEmail(d.email) : "";
  const phoneN = normalizePhone(d.phone);
  const dup = await findPossibleDuplicate(emailN || "\u0000", phoneN);
  const reference = await nextReference();
  const canSeeAll = hasPermission(actor.permissions, "leads.read_all");
  const [row] = await db()
    .insert(leads)
    .values({
      reference,
      name: d.name,
      email: d.email,
      emailNormalized: emailN,
      phone: d.phone,
      phoneNormalized: phoneN,
      city: d.city,
      projectType: d.projectType,
      budget: d.budget,
      description: d.description,
      source: d.source,
      sourceDetail: "admin",
      statusId: await defaultStatusId(),
      // Someone who can only see assigned leads must own what they create.
      assignedToId: canSeeAll ? null : actor.id,
      possibleDuplicateOfId: dup?.id ?? null,
    })
    .returning({ id: leads.id });
  await db()
    .insert(leadActivities)
    .values({ leadId: row!.id, actorId: actor.id, type: "created", toValue: d.source });
  await audit(actor, {
    action: "lead.created",
    entityType: "lead",
    entityId: row!.id,
    summary: reference,
  });
  return { id: row!.id, reference };
}

// ───────────── configuration ─────────────

export async function listStatuses() {
  return db().select().from(leadStatuses).orderBy(asc(leadStatuses.sortOrder));
}

export const statusInput = z.object({
  id: z.string().uuid().optional(),
  key: z
    .string()
    .trim()
    .regex(/^[a-z0-9_]{2,40}$/, "Lowercase letters, numbers and underscores"),
  label: z.string().trim().min(2).max(60),
  sortOrder: z.coerce.number().int().min(0).max(1000),
  isClosed: z.boolean(),
  isWon: z.boolean(),
  isDefault: z.boolean(),
  isActive: z.boolean(),
});

export async function saveStatus(actor: Actor, input: z.input<typeof statusInput>) {
  const { id, ...d } = statusInput.parse(input);
  if (d.isWon && !d.isClosed)
    throw new AppError("VALIDATION", "A won status must also be closed.", {
      isWon: "Won statuses are closed",
    });
  if (d.isDefault && (d.isClosed || !d.isActive))
    throw new AppError("VALIDATION", "The default status must be open and active.", {
      isDefault: "Must be open and active",
    });
  return db().transaction(async (tx) => {
    if (d.isDefault) await tx.update(leadStatuses).set({ isDefault: false });
    if (id && !d.isActive) {
      const [cur] = await tx.select().from(leadStatuses).where(eq(leadStatuses.id, id));
      if (cur?.isDefault && !d.isDefault)
        throw new AppError("VALIDATION", "Choose another default status first.");
    }
    const [row] = id
      ? await tx.update(leadStatuses).set(d).where(eq(leadStatuses.id, id)).returning()
      : await tx.insert(leadStatuses).values(d).returning();
    if (!row) throw new AppError("NOT_FOUND", "Status not found.");
    await audit(
      actor,
      {
        action: id ? "lead_status.updated" : "lead_status.created",
        entityType: "lead_status",
        entityId: row.id,
        summary: d.label,
      },
      tx,
    );
    return row;
  });
}

/** Active users whose role lets them work leads. */
export async function assignableUsers() {
  const rows = await db()
    .select({
      id: users.id,
      name: users.name,
      roleKey: roles.key,
      permission: rolePermissions.permission,
    })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .leftJoin(rolePermissions, eq(rolePermissions.roleId, roles.id))
    .where(eq(users.isActive, true));
  const ok = new Map<string, { id: string; name: string }>();
  for (const r of rows) {
    if (
      r.roleKey === "super_admin" ||
      r.permission === "leads.read_all" ||
      r.permission === "leads.read_assigned"
    )
      ok.set(r.id, { id: r.id, name: r.name });
  }
  return [...ok.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// ───────────── reporting ─────────────

export async function leadStats(actor: Actor) {
  const vis = visibilityFilter(actor);
  const base = and(isNull(leads.deletedAt), vis);
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 86400_000);
  const [byStatus, [week], [overdue], [unassigned], [dups], responseRows] = await Promise.all([
    db()
      .select({
        id: leadStatuses.id,
        label: leadStatuses.label,
        isClosed: leadStatuses.isClosed,
        isWon: leadStatuses.isWon,
        n: count(leads.id),
      })
      .from(leadStatuses)
      .leftJoin(leads, and(eq(leads.statusId, leadStatuses.id), base))
      .groupBy(leadStatuses.id)
      .orderBy(asc(leadStatuses.sortOrder)),
    db()
      .select({ n: count() })
      .from(leads)
      .where(and(base, gte(leads.submittedAt, weekAgo))),
    db()
      .select({ n: count() })
      .from(leads)
      .innerJoin(leadStatuses, eq(leadStatuses.id, leads.statusId))
      .where(and(base, lt(leads.nextFollowUpAt, now), eq(leadStatuses.isClosed, false))),
    db()
      .select({ n: count() })
      .from(leads)
      .innerJoin(leadStatuses, eq(leadStatuses.id, leads.statusId))
      .where(and(base, isNull(leads.assignedToId), eq(leadStatuses.isClosed, false))),
    db()
      .select({ n: count() })
      .from(leads)
      .where(and(base, isNotNull(leads.possibleDuplicateOfId))),
    db()
      .select({ submittedAt: leads.submittedAt, firstContactedAt: leads.firstContactedAt })
      .from(leads)
      .where(
        and(
          base,
          isNotNull(leads.firstContactedAt),
          gte(leads.submittedAt, new Date(now.getTime() - 90 * 86400_000)),
        ),
      ),
  ]);
  const total = byStatus.reduce((s, r) => s + Number(r.n), 0);
  const won = byStatus.filter((r) => r.isWon).reduce((s, r) => s + Number(r.n), 0);
  const closed = byStatus.filter((r) => r.isClosed).reduce((s, r) => s + Number(r.n), 0);
  const hours = responseRows
    .map((r) => (r.firstContactedAt!.getTime() - r.submittedAt.getTime()) / 3600_000)
    .sort((a, b) => a - b);
  const median = hours.length ? hours[Math.floor(hours.length / 2)]! : null;
  return {
    total,
    newThisWeek: week?.n ?? 0,
    overdueFollowUps: overdue?.n ?? 0,
    unassignedOpen: unassigned?.n ?? 0,
    possibleDuplicates: dups?.n ?? 0,
    byStatus: byStatus.map((r) => ({
      id: r.id,
      label: r.label,
      count: Number(r.n),
      isClosed: r.isClosed,
      isWon: r.isWon,
    })),
    winRate: closed ? won / closed : null,
    medianFirstResponseHours: median,
  };
}
