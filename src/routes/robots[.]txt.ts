import { createFileRoute } from "@tanstack/react-router";
import { env } from "@/server/env.server";

/** robots.txt: everything public is crawlable; the admin panel and APIs are not. */
export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: () =>
        new Response(
          [
            "User-agent: *",
            "Allow: /",
            "Disallow: /admin",
            "Disallow: /api/",
            "",
            `Sitemap: ${env().SITE_URL}/sitemap.xml`,
            "",
          ].join("\n"),
          {
            headers: {
              "content-type": "text/plain; charset=utf-8",
              "cache-control": "public, max-age=3600",
            },
          },
        ),
    },
  },
});
