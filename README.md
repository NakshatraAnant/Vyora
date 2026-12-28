# VYORA — website, CMS and enquiry platform

VYORA's public website plus the operational foundation behind it: a PostgreSQL
database, a secure admin panel, website content management, the enquiry/lead
pipeline, portfolio, services, materials, insights, media library, users, roles
and audit log.

Built on the existing TanStack Start + React frontend (originally created in
[Lovable](https://lovable.dev)).

|              |                                                   |
| ------------ | ------------------------------------------------- |
| Public site  | `http://localhost:8080/`                          |
| Admin panel  | `http://localhost:8080/admin` (no public sign-up) |
| Health check | `http://localhost:8080/api/health`                |

## Quick start (local)

Requirements: Node.js 22+ (tested on 24) and [Bun](https://bun.sh) for installing: the
lockfile is `bun.lock`, and `npm install` would ignore it. No Docker needed — local development uses an embedded PostgreSQL (PGlite).

```bash
bun install
cp .env.example .env          # then set APP_SECRET to a long random value
npm run db:start              # terminal 1 — embedded Postgres on :54329 (data in .data/pglite)
npm run db:setup              # terminal 2 — apply migrations + seed content
npm run admin:create -- --email you@example.com --name "Your Name"   # prompts for a password
npm run dev                   # http://localhost:8080
```

Or run database + migrations + seed + dev server together: `npm run dev:all`.

## Scripts

| Command                                         | What it does                                                                    |
| ----------------------------------------------- | ------------------------------------------------------------------------------- |
| `npm run dev`                                   | Vite dev server with SSR on port 8080                                           |
| `npm run dev:all`                               | Starts the local DB, migrates, seeds, then `dev`                                |
| `npm run db:start`                              | Embedded Postgres server (PGlite) on 127.0.0.1:54329                            |
| `npm run db:generate`                           | Generate a migration from `src/server/db/schema.ts` into `db/migrations/`       |
| `npm run db:migrate`                            | Apply pending migrations to `DATABASE_URL`                                      |
| `npm run db:seed`                               | Idempotent seed: roles, pipeline stages, built-in images, original site content |
| `npm run admin:create -- --email … --name …`    | Create a Super Admin, or reset one's password                                   |
| `npm run typecheck` / `lint` / `test` / `build` | Quality gates (`npm run check` runs all four)                                   |
| `npm run test:e2e`                              | HTTP smoke tests against a running server (`BASE_URL`, default :8080)           |
| `npm run test:site`                             | Every page at three sizes in Chrome: errors, overflow, accessibility (`BASE`)   |
| `npm run test:journeys`                         | Forms, filters, gallery, slider, boards and menu in Chrome (`BASE`)             |
| `npm run test:journeys:admin`                   | Staff journey and every admin page, with a throwaway account                    |
| `npm run notifications:tick`                    | One pass of message retries, reminders and housekeeping                         |
| `npm run admin:reset-mfa`                       | Turn off two-step sign-in for a locked-out administrator                        |

## Documentation

- [Architecture, stack and module boundaries](docs/ARCHITECTURE.md)
- [Database schema](docs/DATABASE.md)
- [API reference (server functions & HTTP routes)](docs/API.md)
- [Security, authentication & permissions](docs/SECURITY.md)
- [Enquiries, notifications and pipeline](docs/LEADS.md)
- [Deployment & operations](docs/DEPLOYMENT.md)
- [Testing & quality report](docs/TESTING.md)
- [Legal / professional items needing review](docs/COMPLIANCE.md)
- [Transformation report, December 2026](docs/REPORT.md)

## Working with Lovable

This repository can be connected to Lovable. Rules in [AGENTS.md](AGENTS.md)
apply: do not rewrite pushed history; keep the branch working. This project's
database is self-managed (migrations in `db/migrations/`), not Lovable Cloud.
