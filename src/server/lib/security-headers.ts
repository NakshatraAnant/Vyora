/** Security headers for every response the app produces (static files: public/_headers). */
export type HeaderOptions = {
  production: boolean;
  https: boolean;
  /** Space-separated origins allowed to embed the site; empty = nobody. */
  frameAncestors: string;
  reportOnly: boolean;
};

export function newNonce(): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b));
}

export function contentSecurityPolicy(nonce: string | null, o: HeaderOptions): string {
  const d = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
    `frame-ancestors ${o.frameAncestors || "'none'"}`,
    "img-src 'self' data: blob:",
    // The build inlines font subsets smaller than 4 kB as data: URLs.
    "font-src 'self' data:",
    "media-src 'self' https:",
    // Inline style attributes are how React and Framer Motion animate.
    "style-src 'self' 'unsafe-inline'",
    `script-src 'self'${nonce ? ` 'nonce-${nonce}'` : ""}`,
    "connect-src 'self'",
    "frame-src https://www.youtube-nocookie.com https://player.vimeo.com",
    "manifest-src 'self'",
    "worker-src 'self'",
  ];
  if (o.https) d.push("upgrade-insecure-requests");
  return d.join("; ");
}

/** Adds what is missing; a route that sets a stricter policy of its own keeps it. */
export function applySecurityHeaders(h: Headers, nonce: string | null, o: HeaderOptions) {
  const set = (k: string, v: string) => {
    if (!h.has(k)) h.set(k, v);
  };
  set("x-content-type-options", "nosniff");
  set("referrer-policy", "strict-origin-when-cross-origin");
  set("permissions-policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()");
  set("cross-origin-opener-policy", "same-origin");
  // The dev server needs inline scripts, eval and websockets, and editors preview it in a frame.
  if (!o.production) return;
  if (!o.frameAncestors) set("x-frame-options", "DENY");
  if (!h.has("content-security-policy"))
    set(
      o.reportOnly ? "content-security-policy-report-only" : "content-security-policy",
      contentSecurityPolicy(nonce, o),
    );
  if (o.https) set("strict-transport-security", "max-age=31536000; includeSubDomains");
}
