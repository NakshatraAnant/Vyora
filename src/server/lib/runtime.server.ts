/** Cloudflare Workers: sockets, streams and unfinished promises belong to the request that made them. */
export const onWorkers =
  typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
