# Architecture

## Goals

The blueprint (Ch. 22) sets the technology rule: _buy the standard, integrate the
flow, build only the differentiator_. Finance, procurement, inventory and HR belong
in a bought ERP (ERPNext/Odoo recommended after a fit-gap) and B2C CRM may move to
HubSpot/Zoho later. This codebase therefore builds what is VYORA-specific and
needed now — the public website, its CMS, and the enquiry pipeline that feeds
sales — on a foundation that can integrate with those systems rather than
re-implementing them.

## Stack and why

| Layer            | Choice                                                          | Reason                                                                                                                                             |
| ---------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| App framework    | **TanStack Start** (existing) + React 19                        | Already powers the site; SSR, file routing and type-safe _server functions_ give a backend without a second service. Incremental, not a migration. |
| Database         | **PostgreSQL 15+**                                              | Relational integrity for leads, content and audit; runs on every managed provider (Neon, Supabase, RDS, Cloud SQL).                                |
| ORM / migrations | **Drizzle ORM + drizzle-kit**                                   | Typed SQL, small runtime, works on Node and edge runtimes, plain SQL migrations under version control (`db/migrations`).                           |
| DB driver        | **postgres.js** (v3)                                            | Fast, edge-compatible; `prepare: false` keeps it compatible with poolers.                                                                          |
| Local DB         | **PGlite** (embedded Postgres in WASM) + `pglite-server`        | Real Postgres locally and in tests with zero installs (Docker not required).                                                                       |
| Auth             | **Own session auth** (scrypt + DB sessions + httpOnly cookies)  | Internal staff only, no social login; avoids a paid identity vendor; full control of roles/permissions.                                            |
| Validation       | **Zod 4**                                                       | One schema per boundary, shared by forms and server.                                                                                               |
| Media storage    | Local disk (dev) / **S3-compatible** (prod) via `aws4fetch`     | Binaries never in Postgres; R2/S3/Supabase Storage interchangeable.                                                                                |
| Admin UI         | React + TanStack Query + existing Tailwind tokens               | Same brand tokens, denser operational layout.                                                                                                      |
| Tests            | Vitest (unit/integration on PGlite), node:test HTTP smoke tests | Run offline, use the real migrations and seed.                                                                                                     |

## Request flow

```
Browser ──► route loader ──► createServerFn (src/functions/*.ts)
                                │  CSRF middleware (src/start.ts)
                                │  guarded(): session → permission → Zod parse
                                ▼
                         service (src/server/modules/*.service.server.ts)
                                │  business rules, transactions, audit
                                ▼
                         Drizzle ──► PostgreSQL
```

- Public pages call one read-only server function per page (`src/functions/public.ts`).
  Only published, non-deleted, already-due content is returned.
- Admin pages use TanStack Query against `src/functions/admin-*.ts`. Every handler
  runs `guarded([...permissions], schema, input, fn)` — permission checks happen on
  the server for every call.
- Errors: services throw `AppError`; `run()` turns them into a safe client error
  (`VYERR:` JSON with message + field errors). Unknown errors are logged with a
  reference id and shown generically — no stack traces or SQL reach the browser.
- Code under `src/server/**` and files named `*.server.ts` never ship to the
  browser (verified: the client bundle contains no driver, hashing or secret code).

## Folder map

```
db/migrations/            SQL migrations (drizzle-kit output) — source of truth for schema changes
scripts/                  db-migrate, db-seed, create-admin, dev-all, e2e smoke tests
src/content/              content-block registry (field specs + original copy as defaults)
src/data/site.ts          seed content (original sample data) — the live site reads the DB
src/functions/            server functions: public.ts, auth.ts, admin-content.ts, admin-ops.ts
src/server/
  env.server.ts           validated configuration
  db/                     schema.ts, client, seed
  auth/                   password hashing, sessions, request context, policy
  lib/                    errors, logger, audit, rate limit, guard, run
  storage/                storage drivers, image sniffing
  modules/                services: content, media, catalog, portfolio, materials, insights, leads, users
src/routes/               public pages, admin.* pages, HTTP routes (media, upload, sitemap, robots, health)
src/components/site/      public UI (unchanged look) + Markdown renderer, states
src/components/admin/     admin UI kit, media picker, block editor
```

## Content model

- **Records** — verticals, services, portfolio projects, materials, suppliers,
  articles, authors, taxonomy terms: proper tables with publication status
  (`draft / published / archived`), `published_at` (scheduling for articles),
  display order, SEO fields and soft delete.
- **Content blocks** — page copy and site settings (navigation, contact, footer,
  homepage sections, page heroes, legal text, enquiry options) live in
  `site_content` as JSON validated against field specs in `src/content/blocks.ts`.
  The same spec renders the generic admin editor. Defaults equal the original
  hand-written copy, so the site looked identical immediately after the switch.
- **Case studies** — `portfolio_projects.case_study` holds the validated long-form content
  (`src/lib/case-study.ts`): facts, chapters, phases, plans, before/after pairs, material board.
  Six templates only change the order and emphasis of the same sections. A budget band is shown
  only when the client's permission is recorded.
- **City pages** — `landing_pages`, edited under Admin → City pages.
- **Versions** — every save of a page, project, article, material or city page adds a row to
  `content_revisions`; restoring loads the old version into the editor for review.
- **Images** — referenced as `"<bundledKey>"` (original assets in `src/assets/img`,
  registered in the `media` table without duplicating files) or `"media:<uuid>"`
  (uploads in object storage, served from `/media/<uuid>`).

## Honesty rules encoded in the system

- Portfolio records carry `project_nature` (`concept | in_progress | completed`);
  seeded projects are concepts and the site shows the "Concept Visualisation" tag.
- Sample articles carry `is_sample` and are labelled.
- Services and verticals carry `availability` (`launch | planned`); planned items
  appear only under "In development"; the planned Hospitality vertical is seeded as
  an unpublished draft.
- Dashboard counts are enquiries, not revenue — revenue, bookings and GTV are
  deliberately not computed here (blueprint: never add GTV to revenue).

## Enterprise extensibility — module boundaries

| Future module (blueprint ref.)                              | Boundary / hook already in place                                                                                        | Not built (and why)                                                                                                  |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Customer CRM (16.5)                                         | `leads` with configurable stages, owner, score, notes, activity, source; `assignedTo`; reference numbers                | Accounts/contacts, deals with values, B2B RFP pipeline — define after CRM buy/build decision (HubSpot/Zoho per 22.1) |
| Delivery projects, WBS, schedules (14)                      | `portfolio_projects` is **only** the public showcase; delivery belongs in a new `delivery_*` module keyed to a won lead | Gate documents, CPM, EVM — ERP project module per 22.2                                                               |
| BOQ & estimation (14.1, 22.1 "build")                       | Materials have structured specifications; suppliers exist                                                               | Rate library and take-off rules — a dedicated `estimating` module (blueprint marks as _build_)                       |
| Procurement, vendors, POs (13)                              | `suppliers` master + material ↔ supplier link                                                                           | Scorecards, RFQs, POs, three-way match — ERP                                                                         |
| Inventory, finance, billing, HR (17, 19)                    | Audit log, roles/permissions model with delegation-ready permission keys                                                | ERP (ERPNext/Odoo)                                                                                                   |
| QA, site reporting, snags, aftercare/AMC (14.4, VYORA Care) | Media library (photo evidence), audit                                                                                   | Separate `quality` / `care` modules                                                                                  |
| Customer portal / digital project room (22.1 "build")       | Session auth and role model could host a `customer` role; media storage                                                 | Needs delivery data first                                                                                            |
| BI dashboards (31)                                          | Clean relational data, timestamps on every record, lead stage history in `lead_activities`                              | Warehouse + Power BI per 22.1                                                                                        |
| Multi-city (28)                                             | Leads store `city`; content is city-agnostic                                                                            | `city`/`region` dimension on users and leads when Mumbai launches                                                    |

Integration pattern for later modules (blueprint 22.2 "event-based APIs"): the `outbox`
table is written in the same transaction as the domain change and delivered with retries
(docs/LEADS.md). Lead events already use it; add further event kinds there.
