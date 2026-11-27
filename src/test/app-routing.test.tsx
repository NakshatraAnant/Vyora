import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders need the server and
// database, and jsdom never loads the stylesheets React waits on.
const router = () => createRouter({ routeTree, context: { queryClient: new QueryClient() } });

const PUBLIC = [
  "/",
  "/about",
  "/what-we-do",
  "/homes",
  "/atelier",
  "/workplace",
  "/projects",
  "/projects/travertine-house",
  "/materials",
  "/insights",
  "/insights/lighting-layers",
  "/contact",
  "/privacy",
  "/terms",
];
const ADMIN = [
  "/admin",
  "/admin/login",
  "/admin/reset",
  "/admin/leads",
  "/admin/leads/settings",
  "/admin/leads/abc",
  "/admin/projects",
  "/admin/projects/new",
  "/admin/services",
  "/admin/services/new",
  "/admin/materials",
  "/admin/materials/new",
  "/admin/suppliers",
  "/admin/articles",
  "/admin/articles/new",
  "/admin/content",
  "/admin/content/page.home",
  "/admin/categories",
  "/admin/media",
  "/admin/users",
  "/admin/roles",
  "/admin/audit",
  "/admin/account",
];

describe("App routing", () => {
  it.each([...PUBLIC, ...ADMIN])("matches a page for %s", (path) => {
    const matches = router().matchRoutes(path);
    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("login and reset pages sit outside the protected admin layout", () => {
    expect(
      router()
        .matchRoutes("/admin/login")
        .some((m) => m.routeId === "/admin"),
    ).toBe(false);
    expect(
      router()
        .matchRoutes("/admin/leads")
        .some((m) => m.routeId === "/admin"),
    ).toBe(true);
  });
});
