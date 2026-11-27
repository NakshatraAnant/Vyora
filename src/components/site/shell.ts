import { rootRouteId, useLoaderData, type LinkProps } from "@tanstack/react-router";
import type { getSiteShell } from "@/functions/public";

export type SiteShell = Awaited<ReturnType<typeof getSiteShell>>;

/** Site-wide content loaded once by the root route (navigation, contact, footer, SEO defaults). */
export function useSiteShell(): SiteShell {
  return useLoaderData({ from: rootRouteId }) as SiteShell;
}

/** Admin-managed paths are plain strings; the router accepts them as internal links. */
export const asTo = (path: string) => path as NonNullable<LinkProps["to"]>;
