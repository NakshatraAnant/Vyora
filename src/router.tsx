import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { getGlobalStartContext } from "@tanstack/react-start";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient({
    defaultOptions: {
      // Admin editors seed their form state from query data; refetching on window focus
      // would silently overwrite unsaved edits. Data is refreshed after each save instead.
      queries: { refetchOnWindowFocus: false, staleTime: 15_000 },
    },
  });

  // Set per request by securityMiddleware (src/start.ts); undefined in the browser.
  const nonce = (getGlobalStartContext() as { cspNonce?: string } | undefined)?.cspNonce;

  const router = createRouter({
    ...(nonce ? { ssr: { nonce } } : {}),
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
  });

  return router;
};
