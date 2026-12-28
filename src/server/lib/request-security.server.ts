import { env } from "../env.server";
import { isHttpsRequest } from "./client-ip";
import type { HeaderOptions } from "./security-headers";

export function headerOptionsFor(request: Request): HeaderOptions {
  try {
    const e = env();
    return {
      production: e.NODE_ENV === "production",
      https:
        isHttpsRequest({
          protocol: new URL(request.url).protocol,
          header: (n) => request.headers.get(n),
          trustProxy: e.TRUST_PROXY,
        }) ||
        (e.NODE_ENV === "production" && e.SITE_URL.startsWith("https:")),
      frameAncestors: e.FRAME_ANCESTORS.trim(),
      reportOnly: e.CSP_REPORT_ONLY,
    };
  } catch {
    // Misconfigured server: stay strict.
    return { production: true, https: false, frameAncestors: "", reportOnly: false };
  }
}
