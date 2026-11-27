import { useRouteContext } from "@tanstack/react-router";
import { hasPermission, type Permission } from "@/lib/permissions";
import type { SessionUser } from "@/server/auth/types";

/** The signed-in admin user (guaranteed inside /admin routes by the layout's beforeLoad). */
export function useAdminUser(): SessionUser {
  return useRouteContext({ from: "/admin" }).user;
}

export function useCan() {
  const u = useAdminUser();
  return (p: Permission) => hasPermission(u.permissions, p);
}
