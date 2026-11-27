// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import * as schema from "@/server/db/schema";
import {
  actorFromToken,
  authenticate,
  completePasswordReset,
  createSession,
  issuePasswordReset,
  MAX_FAILED_LOGINS,
  revokeSessionByToken,
} from "@/server/auth/auth.service.server";
import { hashPassword, passwordProblem, verifyPassword } from "@/server/auth/password.server";
import { createUser, saveRole, updateUser } from "@/server/modules/users.service.server";
import { makeActor, setupTestDb } from "./db";

let t: Awaited<ReturnType<typeof setupTestDb>>;
beforeAll(async () => {
  t = await setupTestDb();
}, 60_000);
afterAll(async () => {
  await t.close();
});

const PW = "Correct-horse-42-battery";

describe("passwords", () => {
  it("hashes with scrypt and verifies", async () => {
    const h = await hashPassword(PW);
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(h).not.toContain(PW);
    expect(await verifyPassword(PW, h)).toBe(true);
    expect(await verifyPassword("wrong", h)).toBe(false);
  });
  it("enforces the password policy", () => {
    expect(passwordProblem("short1")).not.toBeNull();
    expect(passwordProblem("onlyletterslongenough")).not.toBeNull();
    expect(passwordProblem(PW)).toBeNull();
  });
});

describe("sign-in, sessions and lockout", () => {
  let userId = "";
  beforeAll(async () => {
    const admin = await makeActor(t.db, "super_admin", "root@vyora.test");
    const [role] = await t.db
      .select()
      .from(schema.roles)
      .where(eq(schema.roles.key, "content_manager"));
    userId = (
      await createUser(admin, {
        email: "editor@vyora.test",
        name: "Editor",
        roleId: role!.id,
        password: PW,
      })
    ).id;
  });

  it("authenticates with the right password only (generic error otherwise)", async () => {
    await expect(authenticate("editor@vyora.test", "nope")).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
      message: "The email or password is incorrect.",
    });
    await expect(authenticate("nobody@vyora.test", "nope")).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
      message: "The email or password is incorrect.",
    });
    const u = await authenticate("EDITOR@vyora.test", PW);
    expect(u.id).toBe(userId);
  });

  it("resolves a session token to an actor with the role's permissions; revocation ends it", async () => {
    const s = await createSession(userId, { ipHash: null, userAgent: "test" });
    const [row] = await t.db
      .select()
      .from(schema.sessions)
      .where(eq(schema.sessions.id, s.sessionId));
    expect(row?.tokenHash).not.toBe(s.token); // only a hash is stored
    const a = await actorFromToken(s.token, null);
    expect(a?.roleKey).toBe("content_manager");
    expect(a?.permissions).toContain("portfolio.write");
    expect(a?.permissions).not.toContain("leads.read_all");
    await revokeSessionByToken(s.token);
    expect(await actorFromToken(s.token, null)).toBeNull();
    expect(await actorFromToken("forged-token", null)).toBeNull();
  });

  it("deactivating a user kills their sessions and blocks sign-in", async () => {
    const admin = await makeActor(t.db, "admin", "admin-x@vyora.test");
    const s = await createSession(userId, { ipHash: null, userAgent: null });
    const [role] = await t.db
      .select()
      .from(schema.roles)
      .where(eq(schema.roles.key, "content_manager"));
    await updateUser(admin, { id: userId, name: "Editor", roleId: role!.id, isActive: false });
    expect(await actorFromToken(s.token, null)).toBeNull();
    await expect(authenticate("editor@vyora.test", PW)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await updateUser(admin, { id: userId, name: "Editor", roleId: role!.id, isActive: true });
  });

  it("locks the account after repeated failures", async () => {
    for (let i = 0; i < MAX_FAILED_LOGINS; i++)
      await authenticate("editor@vyora.test", "bad").catch(() => {});
    await expect(authenticate("editor@vyora.test", PW)).rejects.toMatchObject({
      code: "RATE_LIMITED",
    });
    await t.db.update(schema.users).set({ lockedUntil: null }).where(eq(schema.users.id, userId));
  });

  it("password reset links are single-use", async () => {
    const admin = await makeActor(t.db, "admin", "admin-y@vyora.test");
    const { token } = await issuePasswordReset(admin, userId);
    await expect(completePasswordReset(token, "weak")).rejects.toMatchObject({
      code: "VALIDATION",
    });
    await completePasswordReset(token, "A-brand-new-pass-77");
    await expect(completePasswordReset(token, "Another-pass-88xx")).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect((await authenticate("editor@vyora.test", "A-brand-new-pass-77")).id).toBe(userId);
  });
});

describe("user and role administration rules", () => {
  it("only a Super Admin can grant Super Admin", async () => {
    const admin = await makeActor(t.db, "admin", "admin-z@vyora.test");
    const [superRole] = await t.db
      .select()
      .from(schema.roles)
      .where(eq(schema.roles.key, "super_admin"));
    await expect(
      createUser(admin, {
        email: "x@vyora.test",
        name: "Xavier",
        roleId: superRole!.id,
        password: PW,
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("the last active Super Admin cannot be demoted, and nobody can deactivate themselves", async () => {
    const root = await makeActor(t.db, "super_admin", "only-root@vyora.test");
    // Remove other super admins created above so this one is the last.
    const [superRole] = await t.db
      .select()
      .from(schema.roles)
      .where(eq(schema.roles.key, "super_admin"));
    await t.db
      .update(schema.users)
      .set({ isActive: false })
      .where(eq(schema.users.roleId, superRole!.id));
    await t.db.update(schema.users).set({ isActive: true }).where(eq(schema.users.id, root.id));
    await expect(
      updateUser(root, { id: root.id, name: "Root", roleId: superRole!.id, isActive: false }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    const other = await makeActor(t.db, "super_admin", "second-root@vyora.test");
    const [adminRole] = await t.db.select().from(schema.roles).where(eq(schema.roles.key, "admin"));
    await updateUser(other, { id: root.id, name: "Root", roleId: adminRole!.id, isActive: true }); // fine: `other` remains
    // An Administrator (not Super Admin) cannot change a Super Admin.
    const plainAdmin = await makeActor(t.db, "admin", "plain-admin@vyora.test");
    await expect(
      updateUser(plainAdmin, { id: other.id, name: "Two", roleId: adminRole!.id, isActive: true }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    // And the last active Super Admin cannot be demoted, even by themselves.
    await expect(
      updateUser(other, { id: other.id, name: "Two", roleId: adminRole!.id, isActive: true }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("role editing requires roles.manage and the Super Admin role is fixed", async () => {
    const admin = await makeActor(t.db, "admin", "admin-r@vyora.test");
    await expect(
      saveRole(admin, { key: "x_role", name: "X role", permissions: [] }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    const root = await makeActor(t.db, "super_admin", "root-r@vyora.test");
    const [superRole] = await t.db
      .select()
      .from(schema.roles)
      .where(eq(schema.roles.key, "super_admin"));
    await expect(
      saveRole(root, { id: superRole!.id, key: "super_admin", name: "Super", permissions: [] }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    const r = await saveRole(root, {
      key: "estimator",
      name: "Estimator",
      permissions: ["dashboard.view", "content.read"],
    });
    expect(r.id).toBeTruthy();
  });
});
