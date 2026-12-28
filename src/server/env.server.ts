/**
 * Server configuration. Read once, validated with Zod, never exposed to the browser.
 * Locally, values come from `.env` (see `.env.example`); in hosting, from the
 * platform's secret store / environment variables.
 */
import { z } from "zod";
import { proxyLooksUnconfigured } from "./lib/client-ip";

let loaded = false;
function loadDotEnv() {
  if (loaded) return;
  loaded = true;
  // Vite only exposes VITE_* vars to import.meta.env; load .env into process.env for the server.
  // Node 20.12+ provides process.loadEnvFile. Hosted runtimes without a filesystem simply skip this.
  try {
    if (typeof process !== "undefined" && typeof process.loadEnvFile === "function") {
      process.loadEnvFile(".env");
    }
  } catch {
    /* no .env file — rely on the real environment */
  }
}

/**
 * Hosted runtimes (Workers in particular) may not define NODE_ENV at runtime. A production
 * build must then still count as production, otherwise the checks below would silently relax.
 */
const DEFAULT_NODE_ENV = import.meta.env?.PROD ? "production" : "development";

const flag = (dflt: "true" | "false") =>
  z
    .enum(["true", "false"])
    .default(dflt)
    .transform((v) => v === "true");
const blankAsUndefined = <T extends z.ZodTypeAny>(s: T) =>
  z.preprocess((v) => (v === "" ? undefined : v), s);

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default(DEFAULT_NODE_ENV),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  /** Max pooled connections per server instance. Keep at 1 for the local PGlite socket server. */
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).default(5),
  /** Public origin used for canonical URLs, sitemap and Open Graph (no trailing slash). */
  SITE_URL: blankAsUndefined(z.string().url().optional()).transform((s) =>
    (s ?? "").replace(/\/+$/, ""),
  ),
  /** Secret used to hash IP addresses (rate limiting, audit) so raw IPs are never stored. */
  APP_SECRET: z.string().min(32, "APP_SECRET must be at least 32 characters"),
  SESSION_TTL_HOURS: z.coerce
    .number()
    .int()
    .min(1)
    .max(24 * 30)
    .default(12),
  /** Honour X-Forwarded-For / X-Forwarded-Proto. Enable only behind a proxy that overwrites them. */
  TRUST_PROXY: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  COOKIE_SECURE: z
    .enum(["auto", "true", "false"])
    .default("auto")
    .transform((v) => v),
  STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
  STORAGE_LOCAL_DIR: z.string().default(".data/uploads"),
  S3_ENDPOINT: z.string().url().optional(),
  S3_REGION: z.string().default("auto"),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  MEDIA_MAX_BYTES: z.coerce
    .number()
    .int()
    .min(1024)
    .default(10 * 1024 * 1024),
  // ── Email & notifications (docs/LEADS.md) ──
  /** resend = deliver through Resend's HTTP API; log = print instead of sending (development). */
  EMAIL_PROVIDER: z.enum(["none", "resend", "log"]).default("none"),
  RESEND_API_KEY: blankAsUndefined(z.string().optional()),
  /** Verified sender, e.g. "VYORA <studio@example.com>". */
  EMAIL_FROM: blankAsUndefined(z.string().max(200).optional()),
  EMAIL_REPLY_TO: blankAsUndefined(z.string().email().optional()),
  /** Comma-separated team inboxes. Empty = every active user who can see all leads. */
  LEAD_NOTIFY_EMAILS: z
    .string()
    .default("")
    .transform((s) =>
      s
        .split(",")
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean),
    )
    .pipe(z.array(z.string().email()).max(20)),
  /** Optional CRM/automation endpoint that receives signed lead events. */
  CRM_WEBHOOK_URL: blankAsUndefined(z.string().url().startsWith("https://").optional()),
  CRM_WEBHOOK_SECRET: blankAsUndefined(z.string().min(24).optional()),
  /** Bearer token for POST /api/cron/tick (retries, reminders, housekeeping). */
  CRON_SECRET: blankAsUndefined(z.string().min(24).optional()),
  // ── Security ──
  /** required = staff must enrol an authenticator app before using the admin. */
  ADMIN_MFA: z.enum(["required", "optional"]).optional(),
  /** Space-separated origins allowed to frame the site (default: none). */
  FRAME_ANCESTORS: z
    .string()
    .regex(/^[\w\-.:/* ]*$/)
    .default(""),
  /** Report violations instead of blocking them, for a first rollout. */
  CSP_REPORT_ONLY: flag("false"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export type Env = z.infer<typeof schema>;
let cached: Env | undefined;

export function env(): Env {
  if (cached) return cached;
  loadDotEnv();
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid server configuration — ${issues}`);
  }
  const problems = configProblems(parsed.data);
  if (problems.length) throw new Error(`Invalid server configuration — ${problems.join("; ")}`);
  cached = parsed.data;
  return cached;
}

const LOCAL_HOST = /^(localhost|127\.|0\.0\.0\.0|\[?::1)|\.(local|localhost|test)$/i;

/** Rules that span several variables or only apply in production. */
export function configProblems(d: Env): string[] {
  const out: string[] = [];
  if (
    d.STORAGE_DRIVER === "s3" &&
    (!d.S3_ENDPOINT || !d.S3_BUCKET || !d.S3_ACCESS_KEY_ID || !d.S3_SECRET_ACCESS_KEY)
  )
    out.push(
      "STORAGE_DRIVER=s3 needs S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY",
    );
  if (d.EMAIL_PROVIDER === "resend" && (!d.RESEND_API_KEY || !d.EMAIL_FROM))
    out.push("EMAIL_PROVIDER=resend needs RESEND_API_KEY and EMAIL_FROM");
  if (d.CRM_WEBHOOK_URL && !d.CRM_WEBHOOK_SECRET)
    out.push("CRM_WEBHOOK_URL needs CRM_WEBHOOK_SECRET (24+ characters) to sign events");
  if (d.NODE_ENV === "production") {
    if (!d.SITE_URL) out.push("SITE_URL is required in production");
    else {
      const u = new URL(d.SITE_URL);
      if (LOCAL_HOST.test(u.hostname))
        out.push("SITE_URL must not be a local address in production");
      else if (u.protocol !== "https:") out.push("SITE_URL must use https in production");
    }
    if (/replace-with|change-?me|example/i.test(d.APP_SECRET))
      out.push("APP_SECRET is still the placeholder value");
    if (d.EMAIL_PROVIDER === "log") out.push("EMAIL_PROVIDER=log is for development only");
  }
  return out;
}

export const mfaRequired = () => {
  const e = env();
  return (e.ADMIN_MFA ?? (e.NODE_ENV === "production" ? "required" : "optional")) === "required";
};

/** Non-fatal gaps worth showing to administrators (System status in the admin). */
export function configWarnings(d: Env = env()): string[] {
  const out: string[] = [];
  if (d.EMAIL_PROVIDER === "none")
    out.push("Email is not connected. Enquiry alerts and acknowledgements are queued, not sent.");
  if (d.EMAIL_PROVIDER === "log") out.push("Email is in log mode: messages are printed, not sent.");
  if (!d.CRON_SECRET)
    out.push(
      "CRON_SECRET is not set, so retries and reminders only run while the admin is in use.",
    );
  if (d.NODE_ENV === "production" && d.STORAGE_DRIVER === "local")
    out.push("Uploads are stored on local disk, which is lost on serverless hosting.");
  if (proxyLooksUnconfigured())
    out.push(
      "The site is behind a proxy but TRUST_PROXY is off, so all visitors share one rate limit and enquiries may be refused.",
    );
  return out;
}

export const isProduction = () => env().NODE_ENV === "production";

/** Test hook: reset cached config after mutating process.env. */
export function resetEnvForTests() {
  cached = undefined;
}
