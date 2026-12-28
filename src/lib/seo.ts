import { imageSrc } from "./media";

type Match = { loaderData?: unknown };

/** Root loader data carries SITE_URL so heads can build canonical / Open Graph URLs. */
export function siteUrlFrom(matches: readonly Match[] | undefined): string {
  const d = matches?.[0]?.loaderData as { siteUrl?: string } | undefined;
  return d?.siteUrl ?? "";
}

/** Default social share image from the admin SEO settings (root loader data). */
export function shareImageFrom(matches: readonly Match[] | undefined): string | undefined {
  const d = matches?.[0]?.loaderData as { "site.seo"?: { shareImage?: string } } | undefined;
  return d?.["site.seo"]?.shareImage || undefined;
}

export function pageMeta(title: string, description: string) {
  const full = /VYORA/.test(title) ? title : `${title} — VYORA`;
  return [
    { title: full },
    { name: "description", content: description },
    { property: "og:title", content: full },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ];
}

/** Full head: title, description, canonical, Open Graph / Twitter and optional JSON-LD. */
export function seoHead(o: {
  title: string;
  description: string;
  path: string;
  matches?: readonly Match[] | undefined;
  image?: string | null | undefined;
  type?: "website" | "article" | undefined;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[] | undefined;
  noindex?: boolean | undefined;
}) {
  const base = siteUrlFrom(o.matches);
  const url = base ? `${base}${o.path}` : o.path;
  const meta: Record<string, string>[] = pageMeta(o.title, o.description);
  const og = meta.find((m) => m["property"] === "og:type");
  if (og && o.type) og["content"] = o.type;
  meta.push({ property: "og:url", content: url });
  meta.push({ property: "og:site_name", content: "VYORA" });
  const image = o.image || shareImageFrom(o.matches);
  if (image) {
    const src = imageSrc(image);
    const abs = src.startsWith("http") ? src : `${base}${src}`;
    meta.push({ property: "og:image", content: abs }, { name: "twitter:image", content: abs });
  }
  if (o.noindex) meta.push({ name: "robots", content: "noindex" });
  const scripts = o.jsonLd
    ? (Array.isArray(o.jsonLd) ? o.jsonLd : [o.jsonLd]).map((j) => ({
        type: "application/ld+json",
        // JSON.stringify output with "<" escaped cannot break out of the script element.
        children: JSON.stringify(j).replace(/</g, "\\u003c"),
      }))
    : [];
  return { meta, links: [{ rel: "canonical", href: url }], scripts };
}

export function organizationJsonLd(base: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "VYORA",
    url: base || undefined,
    description:
      "Design-led design-and-build enterprise for premium residences, workplaces and hospitality.",
    areaServed: ["Delhi NCR", "Jaipur"],
  };
}

export function breadcrumbJsonLd(base: string, items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: `${base}${it.path}`,
    })),
  };
}
