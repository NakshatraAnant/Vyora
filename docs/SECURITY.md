# Security, authentication & permissions

## Authentication

- Staff accounts only; **no public sign-up**. The first Super Admin is created with
  `npm run admin:create` (password prompted or from `ADMIN_PASSWORD`); no credentials
  are hard-coded or committed.
- Passwords: scrypt (N=2^15, r=8, p=3, 16-byte salt), policy ≥ 12 chars with a letter
  and a digit. Older N=2^17 hashes still work and are upgraded at the next sign-in. See
  "Password hashing and Workers" below. Unknown emails are checked against a dummy hash to equalise timing;
  errors are generic ("email or password is incorrect").
- Brute force: per-IP and per-email rate limits on login, plus an 8-failure lockout
  for 15 minutes.
- Sessions: 32-byte random token in an `httpOnly`, `SameSite=Lax` cookie
  (`__Host-vyora_sid` + `Secure` on HTTPS). Only the SHA-256 of the token is stored.
  Idle expiry `SESSION_TTL_HOURS` (default 12 h, sliding) and absolute 7-day cap.
  Deactivating a user or changing their role revokes their sessions; changing
  your password signs out other sessions.
- Two-step sign-in: authenticator app (TOTP, RFC 6238) with single-use recovery codes. Required
  in production unless `ADMIN_MFA=optional`: staff without it can only reach the set-up screen.
  An administrator can reset it for a colleague; `npm run admin:reset-mfa` covers a locked-out
  last Super Admin.
- Password reset: an administrator issues a single-use, 60-minute link (shown once
  in the admin to share out-of-band).

## Authorisation

Permission keys are in `src/lib/permissions.ts`; roles map to permissions in the
database and are editable by Super Admins.

| Role                        | Summary                                                                                       |
| --------------------------- | --------------------------------------------------------------------------------------------- |
| Super Admin                 | Everything, including roles. At least one must remain active; only Super Admins can grant it. |
| Administrator               | Everything except editing roles.                                                              |
| Marketing / Content Manager | All website content, publishing and media. No leads.                                          |
| Sales Manager               | All leads, assignment, pipeline configuration; reads content.                                 |
| Sales Executive             | Only leads assigned to them; can update and note them.                                        |
| Project Manager             | Portfolio and materials (drafts), media; assigned leads. Cannot publish.                      |
| Read-only User              | Views content in the admin. No personal data.                                                 |

Enforcement is server-side: every admin server function calls
`guarded([...permissions])`; lead queries add a row-level filter for
assigned-only users; publishing requires `content.publish` inside each service.
The UI hides what a role can't use, but hiding is not relied upon.

## Controls by threat

| Threat                 | Control                                                                                                                                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SQL injection          | Drizzle parameterised queries only; the few raw `sql` fragments use bound parameters                                                                                                                                |
| XSS                    | React escaping; CMS Markdown rendered to elements without `innerHTML`; links limited to http(s)/mailto/relative; JSON-LD `<` escaped; SVG uploads refused; media served with `nosniff` and `default-src 'none'` CSP |
| CSRF                   | TanStack CSRF middleware on server functions; Origin check on the upload route; `SameSite=Lax` cookies                                                                                                              |
| Broken access control  | Server-side permission + row-level checks; tests cover forbidden paths                                                                                                                                              |
| Open redirect          | Post-login redirect restricted to `/admin…` paths                                                                                                                                                                   |
| File upload abuse      | Size limit before and after parsing, magic-byte detection, dimension cap, random storage keys, per-user rate limit                                                                                                  |
| Spam / API abuse       | Honeypot, minimum fill time, per-IP and per-email limits on enquiries; DB-backed limits work across instances                                                                                                       |
| Error disclosure       | Generic messages with reference ids; details only in server logs                                                                                                                                                    |
| Sensitive data in logs | Structured logger redacts password/token/session/cookie/hash keys; IPs stored only as HMAC hashes                                                                                                                   |
| Secrets                | Server-only env validated at start; `.env` git-ignored; `.env.example` placeholders only                                                                                                                            |

## Response headers

Set in `src/server/lib/security-headers.ts` for every response the server produces, and in
`public/_headers` for static files served by the host.

| Header                    | Value                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------- |
| Content-Security-Policy   | `script-src 'self'` plus a new nonce per request; no framing, plugins or foreign form posts |
| X-Frame-Options           | `DENY`, unless `FRAME_ANCESTORS` is set                                                     |
| Strict-Transport-Security | One year, including subdomains                                                              |
| Referrer-Policy           | `strict-origin-when-cross-origin`                                                           |
| X-Content-Type-Options    | `nosniff`                                                                                   |
| Permissions-Policy        | Camera, microphone, location and similar off                                                |

CSP, framing and HSTS apply to production builds; the dev server needs inline scripts for hot
reload. HSTS with `includeSubDomains` affects every subdomain: confirm they all use HTTPS
before the first production release. Lovable's editor preview shows the site in a frame, so set
`FRAME_ANCESTORS` there if the preview goes blank.

## Configuration checks

A production server refuses to serve (503, reason in the log only) when `SITE_URL` is missing,
local or not https, when `APP_SECRET` is a placeholder, or when a chosen provider lacks its
keys. `/api/health` reports the same failure to uptime monitors.

## Password hashing and Workers

scrypt with N=2^17, r=8 needs 128 MiB, which is the whole memory limit of a Cloudflare Worker.
Measured in Cloudflare's own runtime (workerd, run locally):

| Setting       | Memory  | Time   |
| ------------- | ------- | ------ |
| 2^17, p=1     | 128 MiB | 530 ms |
| 2^16, p=2     | 64 MiB  | 417 ms |
| **2^15, p=3** | 32 MiB  | 280 ms |
| 2^14, p=5     | 16 MiB  | 225 ms |

All four are settings OWASP lists as equivalent in strength. The local runtime did **not**
enforce the memory limit, so the old setting could not be shown to fail; 2^15 was chosen for
headroom. Real Cloudflare hosting has not been tested, and its CPU limit on the free plan is
well below 280 ms, so sign-in needs a paid Workers plan or a Node host.

## Personal data (DPDP Act 2023)

Enquiries collect only what is needed to respond (name, contact, city, project
details); no government ids or financial data. Consent is captured with a
timestamp; the Privacy Policy is a placeholder pending legal drafting. Leads are
soft-deleted; define a retention period with counsel and add a scheduled purge.
Development and tests use synthetic data (`*.test` / `example.test` addresses).

## Dependency hygiene

Run `npm audit` before releases. Dependencies were not upgraded beyond what the
backend required, to avoid unreviewed changes to the existing frontend.
