/** Authentication server functions for the admin panel. There is no public sign-up. */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SessionUser } from "@/server/auth/types";
import {
  actorFromToken,
  authenticate,
  changeOwnPassword,
  completePasswordReset,
  createSession,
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
import {
  beginEnrolment,
  completeChallenge,
  confirmEnrolment,
  createChallenge,
  disableOwnMfa,
} from "@/server/auth/mfa.server";
import { mfaRequired } from "@/server/env.server";
import { audit } from "@/server/lib/audit.server";
import { enforceRateLimit } from "@/server/lib/rate-limit.server";
import { run } from "@/server/lib/run.server";

const loginInput = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(1).max(200),
});

export const getAdminSession = createServerFn({ method: "GET" }).handler(
  async (): Promise<SessionUser | null> =>
    run(async () => {
      const a = await getActor();
      if (!a) return null;
      const { sessionId: _s, ipHash: _i, renewedUntil: _r, ...user } = a;
      return { ...user, mustEnrolMfa: !user.mfaEnabled && mfaRequired() };
    }),
);

/** Start a session for a user whose sign-in is complete, and record it. */
async function openSession(userId: string, ipHash: string | null, method: string) {
  const s = await createSession(userId, { ipHash, userAgent: userAgent() });
  setSessionCookie(s.token, s.expiresAt);
  const actor = await actorFromToken(s.token, ipHash);
  await audit(actor, {
    action: "auth.login",
    entityType: "user",
    entityId: userId,
    metadata: { method },
  });
}

export const login = createServerFn({ method: "POST" })
  .inputValidator((d: z.input<typeof loginInput>) => d)
  .handler(({ data }) =>
    run(async () => {
      const { email, password } = loginInput.parse(data);
      const ipHash = await clientIpHash();
      await enforceRateLimit(`login:ip:${ipHash ?? "unknown"}`, 20, 15 * 60);
      await enforceRateLimit(`login:email:${email.toLowerCase()}`, 10, 15 * 60);
      const user = await authenticate(email, password);
      if (user.mfaEnabledAt)
        return { step: "code" as const, challenge: await createChallenge(user.id) };
      await openSession(user.id, ipHash, "password");
      return { step: "done" as const };
    }),
  );

const codeInput = z.object({
  challenge: z.string().max(300),
  code: z.string().trim().min(6).max(20),
});
/** Second sign-in step: authenticator or recovery code. */
export const verifyLoginCode = createServerFn({ method: "POST" })
  .inputValidator((d: z.input<typeof codeInput>) => d)
  .handler(({ data }) =>
    run(async () => {
      const d = codeInput.parse(data);
      const ipHash = await clientIpHash();
      await enforceRateLimit(`mfa:ip:${ipHash ?? "unknown"}`, 30, 15 * 60);
      const { userId, method } = await completeChallenge(d.challenge, d.code);
      await openSession(userId, ipHash, method);
      return { ok: true };
    }),
  );

export const startMfa = createServerFn({ method: "POST" }).handler(() =>
  run(async () => beginEnrolment(await requireActor())),
);
export const confirmMfa = createServerFn({ method: "POST" })
  .inputValidator((d: { code: string }) => d)
  .handler(({ data }) =>
    run(async () => confirmEnrolment(await requireActor(), z.string().max(20).parse(data.code))),
  );
export const disableMfa = createServerFn({ method: "POST" })
  .inputValidator((d: { password: string }) => d)
  .handler(({ data }) =>
    run(async () => {
      await disableOwnMfa(await requireActor(), z.string().max(200).parse(data.password));
      return { ok: true };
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
