/**
 * Resolve the client IP for rate limiting and audit hashing.
 *
 * `X-Forwarded-For` is client-controlled unless a trusted proxy overwrites it, so it
 * is only honoured when TRUST_PROXY=true. Cloudflare's `CF-Connecting-IP` is set by
 * the edge and cannot be spoofed through Cloudflare, so it is preferred when present.
 */
export function resolveClientIp(opts: {
  header: (name: string) => string | null | undefined;
  socketIp: string | null | undefined;
  trustProxy: boolean;
}): string | null {
  const cf = opts.header("cf-connecting-ip")?.trim();
  if (cf) return cf;
  if (opts.trustProxy) {
    const xff = opts.header("x-forwarded-for")?.split(",")[0]?.trim();
    if (xff) return xff;
    const real = opts.header("x-real-ip")?.trim();
    if (real) return real;
  }
  const socket = opts.socketIp?.trim() || null;
  if (!opts.trustProxy && socket && PRIVATE.test(socket) && opts.header("x-forwarded-for"))
    unconfiguredProxy = true;
  return socket;
}

const PRIVATE = /^(::ffff:)?(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)|^::1$|^f[cd]/i;
let unconfiguredProxy = false;
/**
 * True once a request came from a private address with a forwarded client address that was
 * ignored: all visitors then look like one, and share one rate limit.
 */
export const proxyLooksUnconfigured = () => unconfiguredProxy;

/** HTTPS detection that also works behind a TLS-terminating proxy that sets X-Forwarded-Proto. */
export function isHttpsRequest(opts: {
  protocol: string | null | undefined;
  header: (name: string) => string | null | undefined;
  trustProxy: boolean;
}): boolean {
  if (opts.protocol === "https:") return true;
  if (opts.header("cf-visitor")?.includes('"https"')) return true;
  return opts.trustProxy && opts.header("x-forwarded-proto")?.split(",")[0]?.trim() === "https";
}
