import type { Permission } from "@/lib/permissions";

/** The authenticated user performing a request, as the server sees it. */
export type Actor = {
  id: string;
  email: string;
  name: string;
  roleKey: string;
  roleName: string;
  permissions: Permission[];
  mfaEnabled: boolean;
  sessionId: string;
  ipHash: string | null;
  /** Set when this request extended the session; the cookie is refreshed to match. */
  renewedUntil?: Date;
};

/** What the admin UI receives about the signed-in user. */
export type SessionUser = Omit<Actor, "sessionId" | "ipHash" | "renewedUntil"> & {
  /** Policy requires an authenticator app and this user has not set one up yet. */
  mustEnrolMfa: boolean;
};
