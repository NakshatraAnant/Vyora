# Enquiries, notifications and the sales pipeline

## What happens when someone sends an enquiry

1. The server validates the form again (`src/lib/enquiry.ts`), applies the rate limit and
   checks for a recent identical submission, so a double click returns the same reference.
2. One database transaction stores the lead, its activity entry, its consultation request (if
   any), the automatic assignment (if switched on), the outgoing messages in `outbox` and the
   in-app notifications. Either all of it is stored or none of it is.
3. The visitor sees their reference number. The message queue is then run once for that lead.
   Nothing that goes wrong in step 3 can undo step 2.

Suspected spam (hidden field filled, or sent implausibly fast) is **kept**, flagged and shown
under Enquiries → Suspected spam. It alerts nobody, so the dashboard counts what nobody has opened yet. "Not spam" on the lead restores it.

## Outgoing messages

| Message                | To                                                               | Channel |
| ---------------------- | ---------------------------------------------------------------- | ------- |
| `lead.team`            | `LEAD_NOTIFY_EMAILS`, or every active user who can see all leads | Email   |
| `lead.acknowledgement` | The customer, with their reference number                        | Email   |
| `lead.created`         | `CRM_WEBHOOK_URL`, if set                                        | Webhook |
| In-app notification    | Lead managers and the assignee                                   | Admin   |

- **Retries:** after 1, 5 and 30 minutes, then 2, 8 and 24 hours. Seven attempts in all.
- **Dead letters:** after the last attempt, or at once when the provider rejects the message
  itself (HTTP 400/422), the message is marked failed, logged, and managers are alerted in the
  admin. Admin → Message log shows every message and can send a failed one again.
- **No duplicates:** each message has a unique key per lead and recipient, rows are claimed
  with a database lock, and the row id is passed to the provider as an idempotency key.
- **Not connected yet:** with `EMAIL_PROVIDER=none` messages wait in the queue without using up
  attempts, and the admin shows a warning. In-app notifications still work.
- Acknowledgements expire after 48 hours, so connecting email later does not send stale ones.
  They never repeat text the visitor typed, so the form cannot be used to relay messages.

### Connecting email (Resend)

1. Verify the sending domain at the provider (SPF and DKIM records).
2. Set `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `EMAIL_FROM` and `LEAD_NOTIFY_EMAILS`.
3. Send a test enquiry and check Admin → Message log.

Another provider needs one function in `src/server/notify/transports.server.ts`.

### Scheduler

Retries and reminders need a regular call, every five minutes:

```
POST /api/cron/tick
Authorization: Bearer $CRON_SECRET
```

On a server with cron, `npm run notifications:tick` does the same. Without either, the queue
only moves when an enquiry arrives or while someone has the admin open.

### Connecting a CRM

Set `CRM_WEBHOOK_URL` (https) and `CRM_WEBHOOK_SECRET`. Each event carries
`Idempotency-Key` and `X-Vyora-Signature: t=<unix>,v1=<hex>`, where `v1` is
HMAC-SHA256 of `<t>.<raw body>`. Reject old timestamps on the receiving side. No specific CRM
is integrated, because none has been chosen.

## Pipeline

New → Contacted → Qualified → Consultation → Site Visit → Proposal → Negotiation → Won / Lost.
Stages can be renamed and reordered under Admin → Settings by roles with `leads.configure`.
Closing as lost requires a reason.

- **Response target:** `responseHours` in the enquiry settings (default 1 hour). A lead is late
  until somebody logs a call, WhatsApp, email or meeting, or moves it on from New.
- **Fit (0–100):** adds up what the visitor told us: budget, timeline, served city, area,
  detail, and whether they asked to meet. It orders the queue. It never hides or rejects anyone.
  The A/B/C score remains a person's judgement.
- **Assignment:** by hand, or automatically to the sales executive with the fewest open leads.
- **Consultations:** the customer's preferred dates are requests. Confirming one in the admin
  does not message the customer or write to a calendar; the screen says so.
- **WhatsApp:** opens a prepared message in WhatsApp. Nothing is sent automatically, since that
  needs an approved WhatsApp Business account.
- **Files:** up to six per enquiry, 10 MB each, JPEG/PNG/WebP/PDF checked by content. They are
  private and served only to staff who may see that lead.
- **Export:** CSV, needs `leads.export`, is written to the audit log, and neutralises cells that
  a spreadsheet would run as formulas.

## Budget estimator

Admin → Pages & settings holds the rate table and an approval switch. Until a rate has been
entered **and** approved, the site shows no figures and offers a personal reply instead. When
approved, the result is a range labelled preliminary. No rates have been invented.
