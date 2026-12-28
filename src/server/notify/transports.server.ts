/** Outbound delivery: email through Resend's HTTP API and signed webhooks. Plain fetch, so it runs on Workers. */
import { createHmac } from "node:crypto";
import { env } from "../env.server";
import { log } from "../lib/logger.server";

/** `permanent` failures (bad address, rejected payload) go straight to the dead-letter queue. */
export class DeliveryError extends Error {
  constructor(
    message: string,
    readonly permanent = false,
  ) {
    super(message);
    this.name = "DeliveryError";
  }
}

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string | undefined;
  idempotencyKey: string;
};
export interface Transports {
  email: ((m: EmailMessage) => Promise<string | null>) | null;
  webhook: ((body: unknown, idempotencyKey: string) => Promise<string | null>) | null;
}

const TIMEOUT_MS = 8000;

async function post(url: string, init: RequestInit) {
  let r: Response;
  try {
    r = await fetch(url, {
      ...init,
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    throw new DeliveryError(`Network error: ${e instanceof Error ? e.message : "unknown"}`);
  }
  if (r.ok) return r;
  const detail = (await r.text().catch(() => "")).slice(0, 300);
  // Wrong key, unverified domain, throttling and outages are fixable, so they stay retryable.
  const permanent = r.status === 400 || r.status === 422;
  throw new DeliveryError(`HTTP ${r.status}${detail ? `: ${detail}` : ""}`, permanent);
}

let override: Transports | undefined;
export function setTransportsForTests(t: Transports | undefined) {
  override = t;
}

/** Channels that are configured right now; null means messages wait in the queue untouched. */
export function transports(): Transports {
  if (override) return override;
  const e = env();
  return {
    email:
      e.EMAIL_PROVIDER === "resend"
        ? async (m) => {
            const r = await post("https://api.resend.com/emails", {
              headers: {
                authorization: `Bearer ${e.RESEND_API_KEY}`,
                "content-type": "application/json",
                "idempotency-key": m.idempotencyKey,
              },
              body: JSON.stringify({
                from: e.EMAIL_FROM,
                to: [m.to],
                subject: m.subject,
                text: m.text,
                html: m.html,
                reply_to: m.replyTo ?? e.EMAIL_REPLY_TO,
              }),
            });
            return ((await r.json()) as { id?: string }).id ?? null;
          }
        : e.EMAIL_PROVIDER === "log"
          ? async (m) => {
              log.info("email.log_mode", { subject: m.subject });
              return "log";
            }
          : null,
    webhook: e.CRM_WEBHOOK_URL
      ? async (body, idempotencyKey) => {
          const raw = JSON.stringify(body);
          const t = Math.floor(Date.now() / 1000);
          const mac = createHmac("sha256", e.CRM_WEBHOOK_SECRET!)
            .update(`${t}.${raw}`)
            .digest("hex");
          await post(e.CRM_WEBHOOK_URL!, {
            headers: {
              "content-type": "application/json",
              "idempotency-key": idempotencyKey,
              "x-vyora-signature": `t=${t},v1=${mac}`,
            },
            body: raw,
          });
          return null;
        }
      : null,
  };
}
