# Database

PostgreSQL, defined in `src/server/db/schema.ts`, migrated by SQL files in
`db/migrations/` (generated with drizzle-kit). All ids are UUIDs
(`gen_random_uuid()`), all timestamps are `timestamptz`.

## Migration workflow

1. Edit `src/server/db/schema.ts`.
2. `npm run db:generate -- --name short_description` → review the new SQL file.
3. `npm run db:migrate` locally; commit the SQL and `db/migrations/meta`.
4. In each environment run `npm run db:migrate` **before** deploying the new code.

Never change production tables by hand. (`drizzle/` and `supabase/migrations/` are
reserved by Lovable and intentionally unused.)

## Added in `0002_platform_expansion`

Only adds: six tables and fifteen columns with defaults. Nothing is dropped or rewritten.

| Table                 | Purpose                                                                          |
| --------------------- | -------------------------------------------------------------------------------- |
| `outbox`              | Outgoing emails and CRM events; unique `dedupe_key`, attempts, lease, last error |
| `staff_notifications` | In-app notifications per user                                                    |
| `consultations`       | Requested dates, mode, status                                                    |
| `lead_files`          | Private attachments (metadata; files are in object storage)                      |
| `landing_pages`       | City and service pages                                                           |
| `content_revisions`   | Earlier versions of pages, projects, articles, materials and city pages          |

Leads gained kind, submission id, brief, contact preference, spam flag, fit, read, contact and
response-target fields. Projects gained `template` and `case_study`. Users gained two-step fields.

## Tables

| Module     | Table                     | Purpose / key constraints                                                                                                                                                                       |
| ---------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| identity   | `roles`                   | Role definitions; `key` unique; `is_system` roles cannot be deleted                                                                                                                             |
|            | `role_permissions`        | (role_id, permission) PK; Super Admin implicitly has all                                                                                                                                        |
|            | `users`                   | Staff accounts; unique `lower(email)`; scrypt `password_hash`; `is_active`; lockout counters                                                                                                    |
|            | `sessions`                | SHA-256 of session token (raw token only in cookie); idle + absolute expiry                                                                                                                     |
|            | `password_reset_tokens`   | Hashed single-use tokens, 60-minute expiry                                                                                                                                                      |
| governance | `audit_logs`              | Append-only actions: actor, action, entity, summary, metadata, hashed IP                                                                                                                        |
|            | `rate_limits`             | Fixed-window counters shared across instances                                                                                                                                                   |
| media      | `media`                   | Metadata only; `kind` bundled/upload; check constraint ties kind to `bundled_key`/`storage_key`; soft delete                                                                                    |
| site       | `site_content`            | JSON content blocks keyed by e.g. `page.home`, validated on write                                                                                                                               |
| taxonomy   | `taxonomy_terms`          | Project / article / material categories; unique (taxonomy, slug)                                                                                                                                |
| catalog    | `verticals`               | Business verticals with `availability` launch/planned                                                                                                                                           |
|            | `services`                | Scope, deliverables, related labels (JSON arrays); FK to vertical, image                                                                                                                        |
|            | `service_projects`        | Service ↔ project links                                                                                                                                                                         |
| portfolio  | `portfolio_projects`      | Public showcase; `project_nature` concept/in_progress/completed; featured; SEO                                                                                                                  |
|            | `portfolio_project_media` | Ordered gallery (media FK `ON DELETE RESTRICT`)                                                                                                                                                 |
| materials  | `materials`               | Specifications, applications, finishes, colours, properties, availability, supplier FK                                                                                                          |
|            | `material_projects`       | Material ↔ project links                                                                                                                                                                        |
|            | `suppliers`               | Supplier master (internal only)                                                                                                                                                                 |
| insights   | `authors`                 | Article authors                                                                                                                                                                                 |
|            | `articles`                | Markdown body, `is_sample`, featured, scheduling via `published_at`                                                                                                                             |
|            | `article_related`         | Curated related reading                                                                                                                                                                         |
| leads      | `lead_statuses`           | Configurable pipeline; flags `is_default`, `is_closed`, `is_won`, `is_active`                                                                                                                   |
|            | `leads`                   | Enquiry fields, normalised email/phone, source, status, priority, A/B/C score, owner, follow-up, lost reason, `possible_duplicate_of_id` (self FK), consent time, hashed IP, first-contact time |
|            | `lead_notes`              | Internal notes                                                                                                                                                                                  |
|            | `lead_activities`         | Stage history and every change (from → to)                                                                                                                                                      |
| sequence   | `lead_reference_seq`      | Backs references like `VY-2026-00042`                                                                                                                                                           |

Common columns on content tables: `publication_status`, `published_at`,
`sort_order`, `seo_title`, `seo_description`, `created_at`, `updated_at`,
`deleted_at` (soft delete). Indexes cover publication listing, lead status /
owner / email / phone / submission date / follow-up, and audit time / entity.

## Seed (`npm run db:seed`)

Idempotent. Creates the seven default roles and permissions, the ten pipeline
stages (blueprint CRM stages + "Contacted"), registers the 18 built-in images,
categories, and — **only when the tables are empty** — the original website content
(3 published verticals + Hospitality as draft, 10 services, 6 concept projects,
12 materials, 6 sample articles).

## Backup and recovery

- Use the provider's automated daily backups + point-in-time recovery (Neon,
  Supabase and RDS all offer PITR); keep ≥ 7 days for leads data.
- Before each migration in production: take a manual snapshot.
- Object storage: enable bucket versioning (R2/S3) so deleted media can be recovered.
- Local data lives in `.data/` (git-ignored). Delete the folder to reset.
- Test restores quarterly into a staging database.
