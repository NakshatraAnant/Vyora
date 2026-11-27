/** Authentication server functions for the admin panel. There is no public sign-up. */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SessionUser } from "@/server/auth/types";
import {
  authenticate,
  changeOwnPassword,
  completePasswordReset,
  createSession,
  permissionsForRole,
  revokeSessionByToken,
} from "@/server/auth/auth.service.server";
import {
  clearSessionCookie,
  clientIpHash,
  getActor,
  readSessionToken,
  requireActor,
  setSessionCookie,
  userAgent,
} from "@/server/auth/context.server";
import { db } from "@/server/db/client.server";
import { roles } from "@/server/db/schema";
import { audit } from "@/server/lib/audit.server";
import { enforceRateLimit } from "@/server/lib/rate-limit.server";
import { run } from "@/server/lib/run.server";
import { eq } from "drizzle-orm";

const loginInput = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(1).max(200),
});

export const getAdminSession = createServerFn({ method: "GET" }).handler(
  async (): Promise<SessionUser | null> =>
    run(async () => {
      const a = await getActor();
      if (!a) return null;
      const { sessionId: _s, ipHash: _i, ...user } = a;
      return user;
    }),
);

export const login = createServerFn({ method: "POST" })
  .inputValidator((d: z.input<typeof loginInput>) => d)
  .handler(({ data }) =>
    run(async () => {
      const { email, password } = loginInput.parse(data);
      const ipHash = await clientIpHash();
      await enforceRateLimit(`login:ip:${ipHash ?? "unknown"}`, 20, 15 * 60);
      await enforceRateLimit(`login:email:${email.toLowerCase()}`, 10, 15 * 60);
      const user = await authenticate(email, password);
      const s = await createSession(user.id, { ipHash, userAgent: userAgent() });
      setSessionCookie(s.token, s.expiresAt);
      const [role] = await db().select().from(roles).where(eq(roles.id, user.roleId));
      const actorLike = {
        id: user.id,
        email: user.email,
        name: user.name,
        roleKey: role!.key,
        roleName: role!.name,
        permissions: await permissionsForRole(role!.id, role!.key),
      };
      await audit(
        { ...actorLike, sessionId: s.sessionId, ipHash },
        { action: "auth.login", entityType: "user", entityId: user.id },
      );
      return actorLike satisfies SessionUser;
    }),
  );

export const logout = createServerFn({ method: "POST" }).handler(() =>
  run(async () => {
    const token = readSessionToken();
    const a = await getActor();
    if (token) await revokeSessionByToken(token);
    clearSessionCookie();
    if (a) await audit(a, { action: "auth.logout", entityType: "user", entityId: a.id });
    return { ok: true };
  }),
);

const changeInput = z.object({
  current: z.string().min(1).max(200),
  password: z.string().min(1).max(200),
});
export const changePassword = createServerFn({ method: "POST" })
  .inputValidator((d: z.input<typeof changeInput>) => d)
  .handler(({ data }) =>
    run(async () => {
      const d = changeInput.parse(data);
      const a = await requireActor();
      await changeOwnPassword(a, d.current, d.password);
      return { ok: true };
    }),
  );

const resetInput = z.object({
  token: z.string().min(20).max(200),
  password: z.string().min(1).max(200),
});
export const resetPassword = createServerFn({ method: "POST" })
  .inputValidator((d: z.input<typeof resetInput>) => d)
  .handler(({ data }) =>
    run(async () => {
      const d = resetInput.parse(data);
      await enforceRateLimit(`reset:ip:${(await clientIpHash()) ?? "unknown"}`, 10, 15 * 60);
      await completePasswordReset(d.token, d.password);
      return { ok: true };
    }),
  );
