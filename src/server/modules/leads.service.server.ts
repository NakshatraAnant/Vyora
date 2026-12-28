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
  consultations,
  CONSULTATION_STATUSES,
  LEAD_KINDS,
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
import { briefRows } from "@/lib/brief";
import { qualify } from "@/lib/qualification";
import { getBlock } from "./content.service.server";
import { filesForLead, uploadTokenFor } from "./lead-files.service.server";
import {
  deliveriesForLead,
  dispatchOutbox,
  enqueueForNewLead,
  notifyAssigned,
} from "./notifications.service.server";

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

  if (d.submissionId) {
    const [seen] = await db()
      .select({ id: leads.id, reference: leads.reference })
      .from(leads)
      .where(eq(leads.submissionId, d.submissionId));
    if (seen)
      return { ok: true, reference: seen.reference, uploadToken: await uploadTokenFor(seen.id) };
  }

  // Honeypot or implausibly fast: could still be a person with an eager autofill, so the lead is
  // stored and shown under "Suspected spam". It just doesn't alert anyone or email the address.
  const isSpam = !!d.website || (d.elapsedMs !== undefined && d.elapsedMs < 2500);
  if (isSpam) log.warn("enquiry.spam_suspected", { honeypot: !!d.website, elapsedMs: d.elapsedMs });
  const ipKey = meta.ipHash ?? "unknown";
  const [byIp, byEmail] = await Promise.all([
    // Generous on purpose: mobile networks and offices put many people behind one address.
    hitRateLimit(`enquiry:ip:${ipKey}`, 30, 3600),
    hitRateLimit(`enquiry:email:${normalizeEmail(d.email)}`, 3, 86400),
  ]);
  if (!byIp.allowed || !byEmail.allowed) {
    log.warn("enquiry.rate_limited", { by: byIp.allowed ? "email" : "address" });
    return {
      ok: false,
      message:
        "We have already received several enquiries from you recently. Our team will be in touch — or try again later.",
    };
  }

  const options = await getBlock("site.enquiry");
  const fieldErrors: Errors = {};
  // Which fields must be present depends on the form and was checked above; here only the values.
  if (d.projectType && !options.projectTypes.includes(d.projectType))
    fieldErrors.projectType = "Please choose a project type.";
  if (d.propertyType && !options.propertyTypes.includes(d.propertyType))
    fieldErrors.propertyType = "Please choose a property type.";
  if (d.budget && !options.budgets.includes(d.budget))
    fieldErrors.budget = "Please choose a budget range.";
  if (d.timeline && !options.timelines.includes(d.timeline))
    fieldErrors.timeline = "Please choose a timeline.";
  if (d.consultation) {
    const today = startOfDayInZone(new Date(), -330).getTime();
    const bad = d.consultation.preferredDates.some((x) => {
      const t = Date.parse(`${x}T00:00:00+05:30`);
      return Number.isNaN(t) || t < today || t > today + 120 * 86400_000;
    });
    if (bad) fieldErrors.consultation = "Please choose dates within the next four months.";
  }
  if (Object.keys(fieldErrors).length)
    return { ok: false, message: "Please check the highlighted fields.", fieldErrors };

  const settings = await getBlock("site.leads");
  const emailN = normalizeEmail(d.email);
  const phoneN = normalizePhone(d.phone);
  const dup = await findPossibleDuplicate(emailN, phoneN);
  const area = d.area ? Number(d.area.replace(/[,\s]/g, "")) : null;
  const reference = await nextReference();
  const statusId = await defaultStatusId();

  const assignedToId = settings.autoAssign && !isSpam ? await leastLoadedExecutive() : null;
  const now = new Date();
  const { total: qualification } = qualify({
    budget: d.budget,
    timeline: d.timeline,
    areaSqft: area,
    description: d.description,
    city: d.city,
    servedCities: settings.servedCities,
    kind: d.kind,
    briefAnswers: briefRows(d.brief).length,
  });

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
        priority: isSpam ? "low" : "normal",
        possibleDuplicateOfId: dup?.id ?? null,
        consentAt: now,
        ipHash: meta.ipHash,
        kind: d.kind,
        submissionId: d.submissionId ?? null,
        contactPreference: d.contactPreference,
        brief: d.brief ?? null,
        qualification,
        isSpam,
        assignedToId,
        slaDueAt: isSpam ? null : new Date(now.getTime() + settings.responseHours * 3600_000),
      })
      // Two identical submissions in flight at once: the loser inserts nothing.
      .onConflictDoNothing({ target: leads.submissionId })
      .returning({ id: leads.id });
    if (!row) return null;
    await tx.insert(leadActivities).values({ leadId: row.id, type: "created", toValue: "website" });
    if (dup)
      await tx
        .insert(leadActivities)
        .values({ leadId: row.id, type: "duplicate_flagged", toValue: dup.reference });
    if (assignedToId) {
      const [u] = await tx
        .select({ name: users.name })
        .from(users)
        .where(eq(users.id, assignedToId));
      await tx
        .insert(leadActivities)
        .values({ leadId: row.id, type: "assigned", toValue: `${u?.name} (automatic)` });
    }
    if (d.consultation)
      await tx.insert(consultations).values({ leadId: row.id, ...d.consultation });
    if (!isSpam)
      await enqueueForNewLead(tx, {
        id: row.id,
        reference,
        kind: d.kind,
        email: d.email.trim(),
        city: d.city,
        assignedToId,
      });
    return row;
  });
  if (!lead) {
    const [first] = await db()
      .select({ id: leads.id, reference: leads.reference })
      .from(leads)
      .where(eq(leads.submissionId, d.submissionId!));
    return {
      ok: true,
      reference: first!.reference,
      uploadToken: await uploadTokenFor(first!.id),
    };
  }
  log.info("enquiry.received", { leadId: lead.id, reference, kind: d.kind, duplicate: !!dup });
  // Committed. First delivery attempt is time-boxed; whatever it doesn't finish is retried later.
  if (!isSpam)
    await dispatchOutbox({ leadId: lead.id, limit: 6, budgetMs: 4000 }).catch((error) =>
      log.error("outbox.first_attempt_failed", { leadId: lead.id, error }),
    );
  return { ok: true, reference, uploadToken: await uploadTokenFor(lead.id) };
}

/** The active sales executive with the fewest open leads (ties: whoever was added first). */
async function leastLoadedExecutive(): Promise<string | null> {
  const [u] = await db()
    .select({ id: users.id, n: count(leadStatuses.id) })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .leftJoin(leads, and(eq(leads.assignedToId, users.id), isNull(leads.deletedAt)))
    .leftJoin(
      leadStatuses,
      and(eq(leadStatuses.id, leads.statusId), eq(leadStatuses.isClosed, false)),
    )
    .where(and(eq(roles.key, "sales_executive"), eq(users.isActive, true)))
    .groupBy(users.id, users.createdAt)
    .orderBy(asc(count(leadStatuses.id)), asc(users.createdAt))
    .limit(1);
  return u?.id ?? null;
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
  unread: z.coerce.boolean().optional(),
  spam: z.coerce.boolean().optional(),
  late: z.coerce.boolean().optional(),
  kind: z.enum(LEAD_KINDS).optional(),
  city: z.string().trim().max(80).optional(),
  budget: z.string().trim().max(80).optional(),
  projectType: z.string().trim().max(80).optional(),
  open: z.coerce.boolean().optional(),
  sort: z.enum(["newest", "oldest", "follow_up", "qualification"]).default("newest"),
  /** Browser timezone offset in minutes (Date#getTimezoneOffset); defaults to IST. */
  tzOffsetMinutes: z.coerce.number().int().min(-840).max(840).optional(),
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
  kind: (typeof LEAD_KINDS)[number];
  unread: boolean;
  qualification: number;
  score: "A" | "B" | "C" | null;
  source: string;
  lastContactedAt: string | null;
  /** Response target: due time, or null once answered or not applicable. */
  slaDueAt: string | null;
};

/**
 * Start of the viewer's day. `tzOffsetMinutes` is the browser's Date#getTimezoneOffset()
 * (IST = -330), so "due today" matches the team's calendar, not the server's (often UTC).
 */
export function startOfDayInZone(now: Date, tzOffsetMinutes: number) {
  const local = new Date(now.getTime() - tzOffsetMinutes * 60_000);
  local.setUTCHours(0, 0, 0, 0);
  return new Date(local.getTime() + tzOffsetMinutes * 60_000);
}

function leadFilter(actor: Actor, q: z.output<typeof leadListQuery>) {
  const now = new Date();
  const today = startOfDayInZone(now, q.tzOffsetMinutes ?? -330);
  const tomorrow = new Date(today.getTime() + 86400_000);
  const term = q.q ? `%${q.q.replace(/[%_]/g, "")}%` : undefined;
  return and(
    isNull(leads.deletedAt),
    visibilityFilter(actor),
    // Suspected spam has its own view, but a search always looks everywhere.
    q.spam ? eq(leads.isSpam, true) : term ? undefined : eq(leads.isSpam, false),
    q.unread ? isNull(leads.readAt) : undefined,
    q.late ? and(isNull(leads.firstContactedAt), lt(leads.slaDueAt, now)) : undefined,
    q.kind ? eq(leads.kind, q.kind) : undefined,
    q.city ? ilike(leads.city, `%${q.city.replace(/[%_]/g, "")}%`) : undefined,
    q.budget ? eq(leads.budget, q.budget) : undefined,
    q.projectType ? eq(leads.projectType, q.projectType) : undefined,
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
    q.open || q.late ? eq(leadStatuses.isClosed, false) : undefined,
  );
}

export async function listLeads(actor: Actor, input: LeadListQuery): Promise<Paged<LeadRow>> {
  const q = leadListQuery.parse(input);
  const where = leadFilter(actor, q);
  const order =
    q.sort === "oldest"
      ? [asc(leads.submittedAt)]
      : q.sort === "follow_up"
        ? [sql`${leads.nextFollowUpAt} ASC NULLS LAST`, desc(leads.submittedAt)]
        : q.sort === "qualification"
          ? [desc(leads.qualification), desc(leads.submittedAt)]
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
      kind: l.kind,
      unread: !l.readAt,
      qualification: l.qualification,
      score: l.score,
      source: l.source,
      lastContactedAt: l.lastContactedAt?.toISOString() ?? null,
      slaDueAt: !l.firstContactedAt && !s.isClosed ? (l.slaDueAt?.toISOString() ?? null) : null,
    })),
    total: total?.n ?? 0,
    page: q.page,
    pageSize: q.pageSize,
  };
}

// ───────────── detail ─────────────

export async function getLead(actor: Actor, id: string) {
  const l = await loadVisibleLead(actor, id);
  // Opening a lead marks it read for the whole team, once.
  if (!l.readAt) {
    const done = await db()
      .update(leads)
      .set({ readAt: new Date() })
      .where(and(eq(leads.id, id), isNull(leads.readAt)))
      .returning({ id: leads.id });
    if (done.length)
      await db().insert(leadActivities).values({ leadId: id, actorId: actor.id, type: "opened" });
  }
  const [files, deliveries, meetings] = await Promise.all([
    filesForLead(id),
    deliveriesForLead(id),
    db()
      .select()
      .from(consultations)
      .where(eq(consultations.leadId, id))
      .orderBy(desc(consultations.createdAt)),
  ]);
  const settings = await getBlock("site.leads");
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
  const { ipHash: _ip, emailNormalized: _e, phoneNormalized: _p, submissionId: _s, ...lead } = l;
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
      readAt: null,
      lastContactedAt: l.lastContactedAt?.toISOString() ?? null,
      slaDueAt: l.slaDueAt?.toISOString() ?? null,
    },
    qualificationParts: qualify({
      budget: l.budget,
      timeline: l.timeline,
      areaSqft: l.areaSqft,
      description: l.description,
      city: l.city,
      servedCities: settings.servedCities,
      kind: l.kind,
      briefAnswers: briefRows(l.brief).length,
    }).parts,
    files,
    deliveries,
    consultations: meetings.map((m) => ({
      id: m.id,
      status: m.status,
      mode: m.mode,
      preferredDates: m.preferredDates,
      timeWindow: m.timeWindow,
      location: m.location,
      scheduledFor: m.scheduledFor?.toISOString() ?? null,
    })),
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
    isSpam: z.boolean().optional(),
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
    // Moving a lead forward means it was contacted; closing a lead straight from new does not.
    if (!to.isDefault && !to.isClosed) {
      set.lastContactedAt = new Date();
      if (!lead.firstContactedAt) set.firstContactedAt = new Date();
    }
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
  if (d.isSpam !== undefined && d.isSpam !== lead.isSpam) {
    set.isSpam = d.isSpam;
    acts.push({ type: d.isSpam ? "marked_spam" : "not_spam", fromValue: null, toValue: null });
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
    if (set.assignedToId && set.assignedToId !== actor.id)
      await notifyAssigned(tx, lead, set.assignedToId);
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
  if (set.assignedToId && set.assignedToId !== actor.id)
    await dispatchOutbox({ leadId: lead.id, limit: 2, budgetMs: 3000 }).catch((error) =>
      log.error("outbox.assign_failed", { leadId: lead.id, error }),
    );
  return { changed: true };
}

/** Record that someone actually spoke or wrote to the customer. Stops the response clock. */
export async function logContact(
  actor: Actor,
  leadId: string,
  channel: "call" | "whatsapp" | "email" | "meeting",
) {
  if (!hasPermission(actor.permissions, "leads.write")) throw forbidden();
  const lead = await loadVisibleLead(actor, leadId);
  const now = new Date();
  await db().transaction(async (tx) => {
    await tx
      .update(leads)
      .set({
        lastContactedAt: now,
        firstContactedAt: lead.firstContactedAt ?? now,
        updatedAt: now,
      })
      .where(eq(leads.id, lead.id));
    await tx
      .insert(leadActivities)
      .values({ leadId: lead.id, actorId: actor.id, type: "contacted", toValue: channel });
  });
}

export const consultationUpdateInput = z.object({
  id: z.string().uuid(),
  leadId: z.string().uuid(),
  status: z.enum(CONSULTATION_STATUSES),
  scheduledFor: z.string().datetime({ offset: true }).nullable(),
});

export async function updateConsultation(
  actor: Actor,
  d: z.output<typeof consultationUpdateInput>,
) {
  if (!hasPermission(actor.permissions, "leads.write")) throw forbidden();
  const lead = await loadVisibleLead(actor, d.leadId);
  if (d.status === "confirmed" && !d.scheduledFor)
    throw new AppError("VALIDATION", "Choose the agreed date and time first.", {
      scheduledFor: "Required",
    });
  const when = d.scheduledFor ? new Date(d.scheduledFor) : null;
  const [row] = await db()
    .update(consultations)
    .set({
      status: d.status,
      scheduledFor: when,
      ...(d.status === "confirmed" ? { confirmedAt: new Date() } : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(consultations.id, d.id), eq(consultations.leadId, lead.id)))
    .returning();
  if (!row) throw new AppError("NOT_FOUND", "Consultation not found.");
  // A confirmed meeting becomes the lead's next follow-up, so it shows in everyone's queue.
  if (d.status === "confirmed")
    await db()
      .update(leads)
      .set({ nextFollowUpAt: when, updatedAt: new Date() })
      .where(eq(leads.id, lead.id));
  await db()
    .insert(leadActivities)
    .values({
      leadId: lead.id,
      actorId: actor.id,
      type: `consultation_${d.status}`,
      toValue: when?.toISOString() ?? null,
    });
  await audit(actor, {
    action: "lead.consultation_updated",
    entityType: "lead",
    entityId: lead.id,
    summary: `${lead.reference}: ${d.status}`,
  });
}

/** Spreadsheet programs run cells that start with these characters as formulas. */
const csvCell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};
const EXPORT_LIMIT = 5000;

/** CSV of the current filter. Needs its own permission and is always audited. */
export async function exportLeads(actor: Actor, input: LeadListQuery) {
  if (!hasPermission(actor.permissions, "leads.export")) throw forbidden();
  const where = leadFilter(actor, leadListQuery.parse(input));
  const rows = await db()
    .select({ l: leads, status: leadStatuses.label, assignee: users.name })
    .from(leads)
    .innerJoin(leadStatuses, eq(leadStatuses.id, leads.statusId))
    .leftJoin(users, eq(users.id, leads.assignedToId))
    .where(where)
    .orderBy(desc(leads.submittedAt))
    .limit(EXPORT_LIMIT);
  const head =
    "Reference,Submitted,Type,Name,Email,Phone,Prefers,City,Project,Property,Area sq ft,Budget,Timeline,Status,Priority,Score,Qualification,Assigned to,Source,Last contact,Next follow-up,Lost reason,Description";
  const body = rows.map(({ l, status, assignee }) =>
    [
      l.reference,
      l.submittedAt.toISOString(),
      l.kind,
      l.name,
      l.email,
      l.phone,
      l.contactPreference,
      l.city,
      l.projectType,
      l.propertyType,
      l.areaSqft,
      l.budget,
      l.timeline,
      status,
      l.priority,
      l.score,
      l.qualification,
      assignee,
      l.source,
      l.lastContactedAt?.toISOString(),
      l.nextFollowUpAt?.toISOString(),
      l.lostReason,
      l.description,
    ]
      .map(csvCell)
      .join(","),
  );
  await audit(actor, {
    action: "lead.exported",
    entityType: "lead",
    summary: `Exported ${rows.length} leads`,
    metadata: { count: rows.length },
  });
  return { csv: `\uFEFF${[head, ...body].join("\r\n")}`, count: rows.length };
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
  const base = and(isNull(leads.deletedAt), eq(leads.isSpam, false), vis);
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 86400_000);
  const [
    byStatus,
    [week],
    [overdue],
    [unassigned],
    [dups],
    responseRows,
    [unread],
    [late],
    byCity,
    [spam],
  ] = await Promise.all([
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
    db()
      .select({ n: count() })
      .from(leads)
      .where(and(base, isNull(leads.readAt))),
    db()
      .select({ n: count() })
      .from(leads)
      .innerJoin(leadStatuses, eq(leadStatuses.id, leads.statusId))
      .where(
        and(
          base,
          isNull(leads.firstContactedAt),
          lt(leads.slaDueAt, now),
          eq(leadStatuses.isClosed, false),
        ),
      ),
    db()
      .select({ city: leads.city, n: count() })
      .from(leads)
      .where(base)
      .groupBy(leads.city)
      .orderBy(desc(count()))
      .limit(6),
    // Suspected spam alerts nobody, so what hasn't been looked at is counted here.
    db()
      .select({ n: count() })
      .from(leads)
      .where(and(isNull(leads.deletedAt), eq(leads.isSpam, true), isNull(leads.readAt), vis)),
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
    unread: unread?.n ?? 0,
    spamToCheck: spam?.n ?? 0,
    lateResponses: late?.n ?? 0,
    byCity: byCity.map((c) => ({ city: c.city || "Not given", count: Number(c.n) })),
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
