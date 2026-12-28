/**
 * VYORA relational schema (PostgreSQL, Drizzle ORM).
 *
 * Module boundaries (see docs/ARCHITECTURE.md):
 *   identity  — users, roles, role_permissions, sessions, password_reset_tokens
 *   governance— audit_logs, rate_limits
 *   media     — media
 *   site      — site_content (structured page/site blocks)
 *   catalog   — verticals, services, service_projects
 *   portfolio — portfolio_projects, portfolio_project_media, taxonomy_terms
 *   materials — materials, material_projects, suppliers
 *   insights  — authors, articles, article_related
 *   leads     — lead_statuses, leads, lead_notes, lead_activities, lead_files, consultations
 *   messaging — outbox (email/webhook delivery), staff_notifications
 *   landing   — landing_pages (city and campaign pages)
 *   history   — content_revisions
 *
 * "portfolio_projects" are public showcase records. Delivery projects (budgets,
 * BOQ, schedules) are a separate future module and must not reuse this table.
 *
 * Migrations are generated into db/migrations with `npm run db:generate`.
 */
import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  index,
  integer,
  jsonb,
  pgSequence,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  check,
} from "drizzle-orm/pg-core";

import { EMPTY_CASE_STUDY, type CaseStudy } from "../../lib/case-study";
import type { LeadBrief } from "../../lib/brief";

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const createdAt = () => ts("created_at").notNull().defaultNow();
const updatedAt = () => ts("updated_at").notNull().defaultNow();

/** draft → published → archived. Articles may also be "scheduled" via published_at in the future. */
export const PUBLICATION_STATUSES = ["draft", "published", "archived"] as const;
export type PublicationStatus = (typeof PUBLICATION_STATUSES)[number];

// ───────────────────────────── identity ─────────────────────────────

export const roles = pgTable("roles", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  /** System roles can be edited but not deleted; super_admin permissions are fixed. */
  isSystem: boolean("is_system").notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const rolePermissions = pgTable(
  "role_permissions",
  {
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permission: text("permission").notNull(),
  },
  (t) => [primaryKey({ columns: [t.roleId, t.permission] })],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "restrict" }),
    isActive: boolean("is_active").notNull().default(true),
    failedLoginCount: integer("failed_login_count").notNull().default(0),
    lockedUntil: ts("locked_until"),
    lastLoginAt: ts("last_login_at"),
    passwordChangedAt: ts("password_changed_at"),
    /** TOTP secret, AES-256-GCM encrypted with a key derived from APP_SECRET. */
    mfaSecret: text("mfa_secret"),
    mfaEnabledAt: ts("mfa_enabled_at"),
    /** Last accepted 30-second counter: a code can never be replayed. */
    mfaLastCounter: integer("mfa_last_counter").notNull().default(0),
    /** SHA-256 hashes of unused single-use recovery codes. */
    mfaRecoveryHashes: jsonb("mfa_recovery_hashes").$type<string[]>().notNull().default([]),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("users_email_lower_idx").on(sql`lower(${t.email})`)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** SHA-256 of the random session token. The raw token only lives in the cookie. */
    tokenHash: text("token_hash").notNull().unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: ts("expires_at").notNull(),
    lastSeenAt: ts("last_seen_at").notNull().defaultNow(),
    ipHash: text("ip_hash"),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: ts("expires_at").notNull(),
  usedAt: ts("used_at"),
  createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

// ──────────────────────────── governance ────────────────────────────

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    /** Snapshot of the actor's email so the trail survives user deletion. */
    actorEmail: text("actor_email"),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    summary: text("summary").notNull().default(""),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    ipHash: text("ip_hash"),
    createdAt: createdAt(),
  },
  (t) => [
    index("audit_created_idx").on(t.createdAt),
    index("audit_entity_idx").on(t.entityType, t.entityId),
  ],
);

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  windowStart: ts("window_start").notNull(),
  count: integer("count").notNull().default(0),
});

// ─────────────────────────────── media ───────────────────────────────

export const media = pgTable(
  "media",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** "bundled" = an image shipped with the frontend (src/assets/img); "upload" = object storage. */
    kind: text("kind", { enum: ["bundled", "upload"] }).notNull(),
    bundledKey: text("bundled_key").unique(),
    storageKey: text("storage_key").unique(),
    filename: text("filename").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull().default(0),
    width: integer("width"),
    height: integer("height"),
    alt: text("alt").notNull().default(""),
    caption: text("caption").notNull().default(""),
    folder: text("folder").notNull().default("general"),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: ts("deleted_at"),
  },
  (t) => [
    index("media_folder_idx").on(t.folder),
    check(
      "media_kind_ref_chk",
      sql`(${t.kind} = 'bundled' AND ${t.bundledKey} IS NOT NULL) OR (${t.kind} = 'upload' AND ${t.storageKey} IS NOT NULL)`,
    ),
  ],
);

// ─────────────────────────────── site ────────────────────────────────

/**
 * Structured content blocks for site-wide settings and page copy, keyed by a
 * stable identifier (e.g. "site.contact", "page.home"). Each key has a Zod
 * schema and defaults in src/content/blocks.ts, so values are validated on write.
 */
export const siteContent = pgTable("site_content", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<Record<string, unknown>>().notNull(),
  updatedById: uuid("updated_by_id").references(() => users.id, { onDelete: "set null" }),
  updatedAt: updatedAt(),
});

// ─────────────────────────── taxonomy ────────────────────────────────

export const taxonomyTerms = pgTable(
  "taxonomy_terms",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    taxonomy: text("taxonomy", {
      enum: ["project_category", "article_category", "material_category"],
    }).notNull(),
    slug: text("slug").notNull(),
    label: text("label").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("taxonomy_slug_idx").on(t.taxonomy, t.slug)],
);

// ─────────────────────────────── catalog ─────────────────────────────

const seoColumns = () => ({
  seoTitle: text("seo_title").notNull().default(""),
  seoDescription: text("seo_description").notNull().default(""),
});

const publicationColumns = () => ({
  publicationStatus: text("publication_status", { enum: PUBLICATION_STATUSES })
    .notNull()
    .default("draft"),
  publishedAt: ts("published_at"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const verticals = pgTable("verticals", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  line: text("line").notNull().default(""),
  body: text("body").notNull().default(""),
  /** Public path of the vertical's landing page (e.g. /homes). */
  routePath: text("route_path").notNull(),
  /** "launch" = an operating vertical; "planned" = future capability. Never present planned as operating. */
  availability: text("availability", { enum: ["launch", "planned"] })
    .notNull()
    .default("launch"),
  imageId: uuid("image_id").references(() => media.id, { onDelete: "set null" }),
  ...publicationColumns(),
  ...seoColumns(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const services = pgTable(
  "services",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    scope: jsonb("scope").$type<string[]>().notNull().default([]),
    deliverables: jsonb("deliverables").$type<string[]>().notNull().default([]),
    /** Free-text names of related services shown on the public page. */
    relatedLabels: jsonb("related_labels").$type<string[]>().notNull().default([]),
    availability: text("availability", { enum: ["launch", "planned"] })
      .notNull()
      .default("launch"),
    verticalId: uuid("vertical_id").references(() => verticals.id, { onDelete: "set null" }),
    imageId: uuid("image_id").references(() => media.id, { onDelete: "set null" }),
    ...publicationColumns(),
    ...seoColumns(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: ts("deleted_at"),
  },
  (t) => [index("services_pub_idx").on(t.publicationStatus, t.sortOrder)],
);

// ────────────────────────────── portfolio ────────────────────────────

export const PROJECT_TEMPLATES = [
  "residential",
  "villa",
  "apartment",
  "workplace",
  "commercial",
  "bespoke",
] as const;

export const portfolioProjects = pgTable(
  "portfolio_projects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    categoryId: uuid("category_id").references(() => taxonomyTerms.id, { onDelete: "set null" }),
    verticalId: uuid("vertical_id").references(() => verticals.id, { onDelete: "set null" }),
    summary: text("summary").notNull().default(""),
    narrative: jsonb("narrative").$type<string[]>().notNull().default([]),
    location: text("location").notNull().default(""),
    propertyType: text("property_type").notNull().default(""),
    areaSqft: integer("area_sqft"),
    designStyle: text("design_style").notNull().default(""),
    palette: jsonb("palette").$type<string[]>().notNull().default([]),
    /**
     * What the record represents. "concept" = illustrative design study (no client);
     * "in_progress"/"completed" = real client work. Only real, verified work may use
     * the latter two, and the public site labels concepts explicitly.
     */
    projectNature: text("project_nature", { enum: ["concept", "in_progress", "completed"] })
      .notNull()
      .default("concept"),
    coverId: uuid("cover_id").references(() => media.id, { onDelete: "set null" }),
    /** Case-study layout used on the public page. */
    template: text("template", { enum: PROJECT_TEMPLATES }).notNull().default("residential"),
    /** Structured case study (scope, phases, before/after, plans…). Validated by caseStudySchema. */
    caseStudy: jsonb("case_study").$type<CaseStudy>().notNull().default(EMPTY_CASE_STUDY),
    isFeatured: boolean("is_featured").notNull().default(false),
    ...publicationColumns(),
    ...seoColumns(),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: ts("deleted_at"),
  },
  (t) => [index("portfolio_pub_idx").on(t.publicationStatus, t.sortOrder)],
);

export const portfolioProjectMedia = pgTable(
  "portfolio_project_media",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => portfolioProjects.id, { onDelete: "cascade" }),
    mediaId: uuid("media_id")
      .notNull()
      .references(() => media.id, { onDelete: "restrict" }),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.mediaId] })],
);

export const serviceProjects = pgTable(
  "service_projects",
  {
    serviceId: uuid("service_id")
      .notNull()
      .references(() => services.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => portfolioProjects.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.serviceId, t.projectId] })],
);

// ────────────────────────────── materials ────────────────────────────

/** Supplier master — the foundation for the future VYORA Supply / procurement module. */
export const suppliers = pgTable("suppliers", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  contactName: text("contact_name").notNull().default(""),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  city: text("city").notNull().default(""),
  website: text("website").notNull().default(""),
  notes: text("notes").notNull().default(""),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const materials = pgTable(
  "materials",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    categoryId: uuid("category_id").references(() => taxonomyTerms.id, { onDelete: "set null" }),
    origin: text("origin").notNull().default(""),
    description: text("description").notNull().default(""),
    imageId: uuid("image_id").references(() => media.id, { onDelete: "set null" }),
    specifications: jsonb("specifications")
      .$type<{ label: string; value: string }[]>()
      .notNull()
      .default([]),
    applications: jsonb("applications").$type<string[]>().notNull().default([]),
    finishes: jsonb("finishes").$type<string[]>().notNull().default([]),
    colours: jsonb("colours").$type<string[]>().notNull().default([]),
    properties: jsonb("properties").$type<string[]>().notNull().default([]),
    supplierId: uuid("supplier_id").references(() => suppliers.id, { onDelete: "set null" }),
    availability: text("availability", { enum: ["in_library", "on_request", "discontinued"] })
      .notNull()
      .default("in_library"),
    ...publicationColumns(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: ts("deleted_at"),
  },
  (t) => [index("materials_pub_idx").on(t.publicationStatus, t.sortOrder)],
);

export const materialProjects = pgTable(
  "material_projects",
  {
    materialId: uuid("material_id")
      .notNull()
      .references(() => materials.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => portfolioProjects.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.materialId, t.projectId] })],
);

// ────────────────────────────── insights ─────────────────────────────

export const authors = pgTable("authors", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  roleTitle: text("role_title").notNull().default(""),
  bio: text("bio").notNull().default(""),
  avatarId: uuid("avatar_id").references(() => media.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const articles = pgTable(
  "articles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    categoryId: uuid("category_id").references(() => taxonomyTerms.id, { onDelete: "set null" }),
    authorId: uuid("author_id").references(() => authors.id, { onDelete: "set null" }),
    coverId: uuid("cover_id").references(() => media.id, { onDelete: "set null" }),
    excerpt: text("excerpt").notNull().default(""),
    /** Body in a safe Markdown subset (headings, emphasis, links, lists, quotes). Rendered without raw HTML. */
    body: text("body").notNull().default(""),
    readingMinutes: integer("reading_minutes").notNull().default(1),
    isFeatured: boolean("is_featured").notNull().default(false),
    /** Sample editorial is labelled as such on the public site. */
    isSample: boolean("is_sample").notNull().default(false),
    ...publicationColumns(),
    ...seoColumns(),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: ts("deleted_at"),
  },
  (t) => [index("articles_pub_idx").on(t.publicationStatus, t.publishedAt)],
);

export const articleRelated = pgTable(
  "article_related",
  {
    articleId: uuid("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    relatedId: uuid("related_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.articleId, t.relatedId] })],
);

// ──────────────────────────────── leads ──────────────────────────────

export const leadStatuses = pgTable("lead_statuses", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull().unique(),
  label: text("label").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  /** Closed statuses end the pipeline (won or lost). */
  isClosed: boolean("is_closed").notNull().default(false),
  isWon: boolean("is_won").notNull().default(false),
  /** The status new enquiries receive. Exactly one should be default. */
  isDefault: boolean("is_default").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: createdAt(),
});

export const LEAD_PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export const LEAD_SOURCES = [
  "website",
  "referral",
  "partner",
  "developer",
  "event",
  "social",
  "phone",
  "walk_in",
  "other",
] as const;

/** What the visitor asked for. Every kind lands in the same pipeline. */
export const LEAD_KINDS = [
  "enquiry",
  "consultation",
  "brief",
  "estimate",
  "proposal",
  "partner",
] as const;

/** Backs the human-friendly lead reference (VY-YYYY-NNNNN). */
export const leadReferenceSeq = pgSequence("lead_reference_seq", { startWith: 1 });

export const leads = pgTable(
  "leads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Human-friendly reference, e.g. VY-2026-00042. */
    reference: text("reference").notNull().unique(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    emailNormalized: text("email_normalized").notNull(),
    phone: text("phone").notNull(),
    phoneNormalized: text("phone_normalized").notNull(),
    city: text("city").notNull(),
    projectType: text("project_type").notNull().default(""),
    propertyType: text("property_type").notNull().default(""),
    areaSqft: integer("area_sqft"),
    budget: text("budget").notNull().default(""),
    timeline: text("timeline").notNull().default(""),
    description: text("description").notNull().default(""),
    source: text("source", { enum: LEAD_SOURCES }).notNull().default("website"),
    /** Page path / campaign tag the enquiry came from. */
    sourceDetail: text("source_detail").notNull().default(""),
    kind: text("kind", { enum: LEAD_KINDS }).notNull().default("enquiry"),
    /** Client-generated id: a double-click or retry returns the first lead instead of creating another. */
    submissionId: text("submission_id").unique(),
    contactPreference: text("contact_preference").notNull().default(""),
    /** Structured answers from the design brief, estimator or partner form. */
    brief: jsonb("brief").$type<LeadBrief | null>(),
    /** Tripped the spam controls. Kept and shown separately, never silently discarded. */
    isSpam: boolean("is_spam").notNull().default(false),
    /** 0–100 completeness/intent signal computed from the answers (src/lib/qualification.ts). */
    qualification: integer("qualification").notNull().default(0),
    /** First time any team member opened the lead. Null = unread. */
    readAt: ts("read_at"),
    lastContactedAt: ts("last_contacted_at"),
    /** Respond-by time from the response-time setting in force when the lead arrived. */
    slaDueAt: ts("sla_due_at"),
    statusId: uuid("status_id")
      .notNull()
      .references(() => leadStatuses.id, { onDelete: "restrict" }),
    priority: text("priority", { enum: LEAD_PRIORITIES }).notNull().default("normal"),
    /** Qualification score per the lead-qualification SOP (A/B/C). */
    score: text("score", { enum: ["A", "B", "C"] }),
    assignedToId: uuid("assigned_to_id").references(() => users.id, { onDelete: "set null" }),
    nextFollowUpAt: ts("next_follow_up_at"),
    lostReason: text("lost_reason").notNull().default(""),
    /** Possible duplicate of an earlier lead (same email or phone). Flag only — never merged automatically. */
    possibleDuplicateOfId: uuid("possible_duplicate_of_id").references(
      (): AnyPgColumn => leads.id,
      {
        onDelete: "set null",
      },
    ),
    consentAt: ts("consent_at"),
    ipHash: text("ip_hash"),
    submittedAt: ts("submitted_at").notNull().defaultNow(),
    firstContactedAt: ts("first_contacted_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: ts("deleted_at"),
  },
  (t) => [
    index("leads_status_idx").on(t.statusId),
    index("leads_assigned_idx").on(t.assignedToId),
    index("leads_email_idx").on(t.emailNormalized),
    index("leads_phone_idx").on(t.phoneNormalized),
    index("leads_submitted_idx").on(t.submittedAt),
    index("leads_follow_up_idx").on(t.nextFollowUpAt),
    index("leads_unread_idx").on(t.readAt),
  ],
);

export const leadNotes = pgTable(
  "lead_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("lead_notes_lead_idx").on(t.leadId)],
);

export const leadActivities = pgTable(
  "lead_activities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    type: text("type").notNull(),
    fromValue: text("from_value"),
    toValue: text("to_value"),
    createdAt: createdAt(),
  },
  (t) => [index("lead_activities_lead_idx").on(t.leadId, t.createdAt)],
);

/** Inspiration images and plans a visitor attached. Private: served only to staff who can see the lead. */
export const leadFiles = pgTable(
  "lead_files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    storageKey: text("storage_key").notNull().unique(),
    filename: text("filename").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("lead_files_lead_idx").on(t.leadId)],
);

export const CONSULTATION_STATUSES = ["requested", "confirmed", "completed", "cancelled"] as const;
export const MEETING_MODES = ["studio", "site", "video", "phone"] as const;

export const consultations = pgTable(
  "consultations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    status: text("status", { enum: CONSULTATION_STATUSES }).notNull().default("requested"),
    mode: text("mode", { enum: MEETING_MODES }).notNull(),
    /** Up to three preferred calendar days (YYYY-MM-DD) in order of preference. */
    preferredDates: jsonb("preferred_dates").$type<string[]>().notNull().default([]),
    timeWindow: text("time_window").notNull().default(""),
    location: text("location").notNull().default(""),
    confirmedAt: ts("confirmed_at"),
    /** Set when a time is agreed. */
    scheduledFor: ts("scheduled_for"),
    /** Id returned by a calendar provider when one is connected. */
    externalEventId: text("external_event_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("consultations_lead_idx").on(t.leadId),
    index("consultations_when_idx").on(t.scheduledFor),
  ],
);

// ────────────────────────────── messaging ────────────────────────────

export const OUTBOX_STATUSES = ["pending", "sending", "sent", "dead", "skipped"] as const;

/**
 * Transactional outbox. Rows are written in the same transaction as the lead, so a stored
 * enquiry always has its notifications queued. Delivery is retried with backoff; after the last
 * attempt the row becomes "dead" (the dead-letter queue shown in the admin), never deleted.
 */
export const outbox = pgTable(
  "outbox",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    leadId: uuid("lead_id").references(() => leads.id, { onDelete: "cascade" }),
    channel: text("channel", { enum: ["email", "webhook"] }).notNull(),
    kind: text("kind").notNull(),
    /** One message per lead, purpose and recipient — inserting twice is a no-op. */
    dedupeKey: text("dedupe_key").notNull().unique(),
    recipient: text("recipient").notNull(),
    subject: text("subject").notNull().default(""),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    status: text("status", { enum: OUTBOX_STATUSES }).notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    nextAttemptAt: ts("next_attempt_at").notNull().defaultNow(),
    /** A worker that crashes mid-send releases the row when this passes. */
    lockedUntil: ts("locked_until"),
    lastError: text("last_error").notNull().default(""),
    providerId: text("provider_id"),
    sentAt: ts("sent_at"),
    /** Messages that lose their meaning with age (acknowledgements) are skipped after this. */
    expiresAt: ts("expires_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("outbox_due_idx").on(t.status, t.nextAttemptAt),
    index("outbox_lead_idx").on(t.leadId),
  ],
);

/** In-app notifications (the bell in the admin). */
export const staffNotifications = pgTable(
  "staff_notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    leadId: uuid("lead_id").references(() => leads.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    dedupeKey: text("dedupe_key").notNull(),
    readAt: ts("read_at"),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("staff_notifications_dedupe_idx").on(t.userId, t.dedupeKey),
    index("staff_notifications_user_idx").on(t.userId, t.readAt),
  ],
);

// ─────────────────────────────── landing ─────────────────────────────

export type LandingSection = { title: string; body: string };
export type LandingFaq = { question: string; answer: string };

/** City and campaign pages at /locations/<slug>. */
export const landingPages = pgTable(
  "landing_pages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    titleAccent: text("title_accent").notNull().default(""),
    city: text("city").notNull().default(""),
    verticalId: uuid("vertical_id").references(() => verticals.id, { onDelete: "set null" }),
    intro: text("intro").notNull().default(""),
    imageId: uuid("image_id").references(() => media.id, { onDelete: "set null" }),
    sections: jsonb("sections").$type<LandingSection[]>().notNull().default([]),
    faqs: jsonb("faqs").$type<LandingFaq[]>().notNull().default([]),
    ...publicationColumns(),
    ...seoColumns(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: ts("deleted_at"),
  },
  (t) => [index("landing_pub_idx").on(t.publicationStatus, t.sortOrder)],
);

// ─────────────────────────────── history ─────────────────────────────

/** Snapshot of a record as it was before each save, so an editor can look back and restore. */
export const contentRevisions = pgTable(
  "content_revisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    snapshot: jsonb("snapshot").$type<Record<string, unknown>>().notNull(),
    savedById: uuid("saved_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("content_revisions_entity_idx").on(t.entityType, t.entityId, t.createdAt)],
);
