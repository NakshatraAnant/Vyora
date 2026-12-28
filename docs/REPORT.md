# VYORA transformation report

28 December 2026. All work is in the working tree of this repository and **uncommitted**.

## A. Summary

The site, CMS and enquiry system are built and work locally as a production build. It is **not
ready to launch**: nobody receives email until an email account is connected, the business
details and legal texts are missing, and the site has never run on its real hosting.

What must happen before launch, in order:

1. Connect email (`RESEND_API_KEY`, `EMAIL_FROM`, `LEAD_NOTIFY_EMAILS`) and a five-minute scheduler
   (`CRON_SECRET`). Until then alerts wait in the queue and appear only inside the admin.
2. Enter verified company details, phone, email and addresses.
3. Have counsel write the five legal pages and clear the "VYORA" name.
4. Deploy to staging, run the migration, and test sign-in and uploads there.

The "Vyora Complete Intelligence Report" named in the brief was not in the repository or attached.
Work followed the findings quoted in the brief, each checked against the code.

## B. Features before and after

| Area                                              | Before                              | Now                                                                            |
| ------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------ |
| Lead notification                                 | **Missing**: stored and logged only | Working in the admin. Email built and tested with a stand-in, needs an account |
| Customer acknowledgement                          | Missing                             | Built, same dependency                                                         |
| CRM connection                                    | Missing                             | Signed webhook built; no CRM has been chosen                                   |
| Security headers                                  | **Insecure**: none on pages         | Working, checked on real responses                                             |
| Two-step staff sign-in                            | Missing                             | Working, required in production                                                |
| Password hashing                                  | At Cloudflare's memory limit        | Uses a quarter of the memory at equivalent strength                            |
| Production configuration                          | Fell back to localhost              | Refuses to serve with a bad configuration                                      |
| CI                                                | Missing                             | Workflow written, not yet run on GitHub                                        |
| Pipeline                                          | Partial                             | Full stage list, response target, reminders, fit, files, export                |
| Unread inbox                                      | Missing                             | Working                                                                        |
| Project pages                                     | Partial: one short layout           | Case studies with six templates                                                |
| Homepage and verticals                            | Requires improvement                | Redesigned                                                                     |
| Materials                                         | Partial: a list                     | 21 materials with their own pages                                              |
| Quiz, budget, consultation, inspiration, partners | Missing                             | Working. Budget shows no figures until rates are approved                      |
| Philosophy, process, FAQs, six city pages         | Missing                             | Working and editable                                                           |
| Legal pages                                       | Placeholder: two                    | Five editable structures, marked draft until approved                          |
| CMS preview and history                           | Missing                             | Preview for projects and city pages; history for all page content              |
| Testimonials                                      | Missing                             | Editable; hidden until a quote with recorded consent is entered (none yet)     |
| Brochures                                         | Missing                             | **Still missing**, see G                                                       |

## C. Architecture and code changes

TanStack Start, React, TypeScript, Drizzle and the seven roles are unchanged. One migration,
`0002_platform_expansion`, only adds tables and columns. See [ARCHITECTURE](ARCHITECTURE.md),
[DATABASE](DATABASE.md) and [API](API.md).

Your own uncommitted edits (26 files when I started) were kept. The code formatter also ran over
`src/` and `scripts/`, so some of those files show formatting changes as well.

## D. Security

| Finding               | Result                                                                                                                                                                                                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VYO-S01 headers       | CSP with a nonce per request, framing, HSTS, referrer and type headers. Confirmed on pages, errors, the admin and APIs                                                                                                                                                                |
| VYO-S02 hashing       | Measured in Cloudflare's own runtime on this PC. The old setting worked there, but it uses the whole memory allowance. Changed to an equivalent with a quarter of the memory; old passwords still work. Sign-in works there with the new setting. **Not tested on Cloudflare itself** |
| VYO-S03 configuration | `SITE_URL` required and must be a public https address; placeholder secrets refused                                                                                                                                                                                                   |
| VYO-S03 enumeration   | Same message and timing for unknown and known addresses                                                                                                                                                                                                                               |
| VYO-S03 two-step      | Authenticator app, single-use recovery codes, no code reuse                                                                                                                                                                                                                           |

Found along the way and fixed:

- **The site would have failed on Cloudflare after the first request.** One database connection was
  shared by all visitors, which Cloudflare does not allow: later pages failed or hung, enquiries
  included. Each request now opens its own connection there. Found by running the real Cloudflare
  build in Cloudflare's runtime on this PC.
- **Production builds could be entirely broken.** `NODE_ENV=development` in `.env` made every
  page of a production build fail. The build script now overrides it.
- **Genuine enquiries could be refused.** The limit was five an hour per network address, which
  many mobile customers share. It is now 30, plus three a day per email address, and the admin
  warns if a proxy makes all visitors look alike.
- **Unsaved pipeline changes could be lost.** Adding a note reset a status that had been picked but
  not saved. Fixed, and covered by the staff journey.
- **A flagged enquiry alerted nobody.** Suspected spam is now kept and counted on the dashboard.

Details: [SECURITY](SECURITY.md).

## E. Enquiries and CRM

Every enquiry is stored together with its notifications in one step, so one cannot exist without
the other. Failed messages are retried seven times over about a day and a half, then listed for a
person to resend. Full description: [LEADS](LEADS.md).

## F. CMS

Editable: every page's text, projects with case studies, galleries, video links, materials, journal,
services, city pages, FAQs, legal pages, contact details, estimator rates and enquiry options.
Images need alt text and are checked by content. Only roles with publishing permission can publish.

Uploaded images are served as uploaded; only the built-in images have responsive sizes.

## G. New experiences, and what was left out

Built: design brief (ten questions, saved in the browser), inspiration studio with saved and
shareable boards, material library, budget form, consultation requests, partner and developer
enquiries, proposal requests, city pages, line-study slider, full-screen gallery, project timelines.

Left out on purpose:

- **3D rooms (WebGL).** The brief also asks for no artificial 3D, and there are no real models.
  It would slow phones for little gain. Responsive images and close-up materials are used instead.
- **Before and after photographs.** The slider supports them, but there are none. The current pair
  is a line drawing traced from the visualisation, and says so.
- **Prices.** No rates were supplied, so none are shown.
- **Brochures.** There is no approved content to put in one.
- **Calendar booking.** Dates are requests until a calendar is connected.

All imagery is concept visualisation and is labelled. No project, client, price or review was invented.

## H. Screenshots

[Desktop, tablet and mobile](screenshots/), taken from the production build with test data only.

## I. Test results

All on this PC (Windows 11, Node 24) on 28 December 2026.

| Check                                                                       | Result                                                  |
| --------------------------------------------------------------------------- | ------------------------------------------------------- |
| Types, lint                                                                 | Clean; 19 lint warnings about developer hot reload only |
| Unit and integration tests                                                  | 114 of 114 passed                                       |
| Smoke tests, Node production build                                          | 38 passed, 1 skipped by design                          |
| Every public page, three sizes: errors, overflow, accessibility             | 90 of 90 clean                                          |
| Visitor journeys: five forms, upload, filter, gallery, slider, boards, menu | 10 of 10 passed                                         |
| Staff journey and every admin page, two sizes                               | All passed: 8 steps and 46 page checks                  |
| Cloudflare build in Cloudflare's runtime: smoke tests, forms, whole admin   | Passed, except file upload, which needs real storage    |

Automated accessibility checks find only part of what matters; nobody has tested with a screen reader.

**Not tested:** real Cloudflare hosting, real email or CRM delivery, real S3/R2 storage, the CI
workflow on GitHub, browsers other than Chrome, page speed scores, and load. Parallel load on Workers
was only tried with six requests at once.

## J. Build and deployment

Both builds succeed: the default Cloudflare one, and Node (`NITRO_PRESET=node-server`). Nothing has been
deployed, pushed or committed, and no production data was touched. The migration ran on the local
development database only.

On Cloudflare, use a pooled database address (Hyperdrive, or the Neon or Supabase pooler), because
each request opens a connection. Sign-in needs a paid Workers plan.

Steps: [DEPLOYMENT](DEPLOYMENT.md).

## K. Environment variables

Every variable is described in [.env.example](../.env.example), without values. Required in
production: `DATABASE_URL`, `APP_SECRET`, `SITE_URL`, S3 storage settings, and the email settings.

## L. What only the business can provide

| Needed                                                        | Why                                                         |
| ------------------------------------------------------------- | ----------------------------------------------------------- |
| Email account and verified domain                             | Alerts and acknowledgements                                 |
| Production database, storage and hosting account              | Deployment                                                  |
| Registered name, address, phone, email, GST if applicable     | Contact, disclosures, search listings                       |
| Privacy, terms, scope, cancellation, disclosures from counsel | Draft notices stay up until approved                        |
| Trademark opinion on "VYORA"                                  | A similar application is on record in the project blueprint |
| Review of the Architects Act wording                          | See [COMPLIANCE](COMPLIANCE.md)                             |
| Real project photographs and client permissions               | All seven projects are concepts                             |
| Approved rates                                                | Budget estimator                                            |
| CRM, calendar and WhatsApp Business choices                   | Connections                                                 |

## M. Readiness

| Area                         | Status                              |
| ---------------------------- | ----------------------------------- |
| Code, design and local tests | Ready for review                    |
| Notifications                | Built; blocked on an email account  |
| Hosting                      | Unproven until a staging deployment |
| Legal and identity           | **Blocks launch**                   |
| Portfolio                    | Honest, but concept work only       |
