# Deployment & operations

## What production needs

| Need                                                      | Options (choose one)                                                                                                                                                  | Indicative cost*                  |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| App hosting (SSR)                                         | Lovable hosting (Cloudflare Workers build, current default), Cloudflare Workers directly, or any Node host via a Nitro preset (Vercel, Netlify, Render, Fly.io, a VM) | Free tier → ~US$5–25/month        |
| PostgreSQL 15+                                            | Neon, Supabase (incl. Lovable Cloud's database), AWS RDS, Google Cloud SQL                                                                                            | Free tier → ~US$19–60/month       |
| Object storage for uploads                                | Cloudflare R2, AWS S3, Supabase Storage (S3 API)                                                                                                                      | Pennies/GB; R2 has no egress fees |
| Email (password resets, enquiry alerts) — _not yet wired_ | Resend, Postmark, Amazon SES, SMTP                                                                                                                                    | Free tier → ~US$10–20/month       |
| Domain + DNS + TLS                                        | Any registrar; TLS via host                                                                                                                                           | ~₹1,000–2,000/year                |

\*Public list prices at the time of writing; confirm with each vendor. No paid
service is required to run locally.

## Environment variables

See `.env.example`. Required in production: `DATABASE_URL`, `APP_SECRET` (≥32
random chars, unique per environment), `SITE_URL` (https origin), and for uploads
`STORAGE_DRIVER=s3` + `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`,
`S3_SECRET_ACCESS_KEY`. Set `DATABASE_POOL_MAX` to 5–10 on Node hosts; on
Cloudflare Workers use a pooler (Cloudflare Hyperdrive, Neon/Supabase pooled URL).
Store values in the host's secret manager (Lovable → Secrets), never in git.

## Release procedure

1. `npm run check` (typecheck, lint, unit/integration tests, production build).
2. Snapshot the production database.
3. `DATABASE_URL=<prod> npm run db:migrate` (forward-only migrations).
4. Deploy the build. First deploy only: `npm run db:seed` and
   `npm run admin:create -- --email … --name …`.
5. `BASE_URL=https://<domain> npm run test:e2e` and check `/api/health`.

## Hosting notes and caveats

- The build is configured by `@lovable.dev/vite-tanstack-config` and targets
  **Cloudflare Workers** by default. The server code uses `node:crypto` (scrypt),
  postgres.js and `aws4fetch`, all supported with Workers' `nodejs_compat`, but a
  Workers deployment **has not been tested here** — no Cloudflare account or
  production database was available. Verify on a staging environment first.
  `STORAGE_DRIVER=local` cannot work on Workers (no filesystem); use `s3`.
- `scrypt` with N=2^17 takes ~100–300 ms CPU; on Workers' free plan the CPU limit
  may be too low for login — use a paid Workers plan or a Node host.
- Rate limits and sessions are stored in Postgres, so they hold across instances.

## Operations

- Logs: structured JSON on stdout/stderr (`LOG_LEVEL`). Errors shown to users
  include a short reference id that appears in the log line.
- Health: `GET /api/health` for uptime monitors.
- Housekeeping (add as a scheduled job once hosting is chosen):
  `pruneExpiredSessions()` and `pruneRateLimits()` in `src/server/**`.
- Backups: see `docs/DATABASE.md`.
