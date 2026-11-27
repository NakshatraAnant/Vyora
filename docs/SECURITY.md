# Security, authentication & permissions

## Authentication

- Staff accounts only; **no public sign-up**. The first Super Admin is created with
  `npm run admin:create` (password prompted or from `ADMIN_PASSWORD`); no credentials
  are hard-coded or committed.
- Passwords: scrypt (N=2^17, r=8, p=1, 16-byte salt), policy ≥ 12 chars with a letter
  and a digit. Unknown emails are checked against a dummy hash to equalise timing;
  errors are generic ("email or password is incorrect").
- Brute force: per-IP and per-email rate limits on login, plus an 8-failure lockout
  for 15 minutes.
- Sessions: 32-byte random token in an `httpOnly`, `SameSite=Lax` cookie
  (`__Host-vyora_sid` + `Secure` on HTTPS). Only the SHA-256 of the token is stored.
  Idle expiry `SESSION_TTL_HOURS` (default 12 h, sliding) and absolute 7-day cap.
  Deactivating a user or changing their role revokes their sessions; changing
  your password signs out other sessions.
- Password reset: an administrator issues a single-use, 60-minute link (shown once
  in the admin to share out-of-band). Automated email delivery needs an email
  provider (see DEPLOYMENT.md).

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

## Personal data (DPDP Act 2023)

Enquiries collect only what is needed to respond (name, contact, city, project
details); no government ids or financial data. Consent is captured with a
timestamp; the Privacy Policy is a placeholder pending legal drafting. Leads are
soft-deleted; define a retention period with counsel and add a scheduled purge.
Development and tests use synthetic data (`*.test` / `example.test` addresses).

## Dependency hygiene

Run `npm audit` before releases. Dependencies were not upgraded beyond what the
backend required, to avoid unreviewed changes to the existing frontend.
