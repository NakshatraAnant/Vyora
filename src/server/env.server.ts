/**
 * Server configuration. Read once, validated with Zod, never exposed to the browser.
 * Locally, values come from `.env` (see `.env.example`); in hosting, from the
 * platform's secret store / environment variables.
 */
import { z } from "zod";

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

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  /** Max pooled connections per server instance. Keep at 1 for the local PGlite socket server. */
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).default(5),
  /** Public origin used for canonical URLs, sitemap and Open Graph (no trailing slash). */
  SITE_URL: z
    .string()
    .url()
    .default("http://localhost:3000")
    .transform((s) => s.replace(/\/+$/, "")),
  /** Secret used to hash IP addresses (rate limiting, audit) so raw IPs are never stored. */
  APP_SECRET: z.string().min(32, "APP_SECRET must be at least 32 characters"),
  SESSION_TTL_HOURS: z.coerce
    .number()
    .int()
    .min(1)
    .max(24 * 30)
    .default(12),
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
  if (parsed.data.STORAGE_DRIVER === "s3") {
    const d = parsed.data;
    if (!d.S3_ENDPOINT || !d.S3_BUCKET || !d.S3_ACCESS_KEY_ID || !d.S3_SECRET_ACCESS_KEY) {
      throw new Error(
        "Invalid server configuration — STORAGE_DRIVER=s3 needs S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY",
      );
    }
  }
  cached = parsed.data;
  return cached;
}

export const isProduction = () => env().NODE_ENV === "production";

/** Test hook: reset cached config after mutating process.env. */
export function resetEnvForTests() {
  cached = undefined;
}
