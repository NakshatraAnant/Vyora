/** Team members, roles and permissions, and the audit log. No public self-registration exists. */
import { and, asc, count, desc, eq, ilike, or, sql } from "drizzle-orm";
import { z } from "zod";
import { ALL_PERMISSIONS, hasPermission, type Permission } from "@/lib/permissions";
import type { Paged } from "@/lib/validation";
import { db } from "../db/client.server";
import { auditLogs, rolePermissions, roles, users } from "../db/schema";
import type { Actor } from "../auth/types";
import { revokeUserSessions } from "../auth/auth.service.server";
import { hashPassword, passwordProblem } from "../auth/password.server";
import { audit } from "../lib/audit.server";
import { AppError, forbidden, isUniqueViolation } from "../lib/errors";

export async function listRoles() {
  const [rs, ps, counts] = await Promise.all([
    db().select().from(roles).orderBy(asc(roles.name)),
    db().select().from(rolePermissions),
    db().select({ roleId: users.roleId, n: count() }).from(users).groupBy(users.roleId),
  ]);
  return rs.map((r) => ({
    ...r,
    permissions:
      r.key === "super_admin"
        ? [...ALL_PERMISSIONS]
        : ps.filter((p) => p.roleId === r.id).map((p) => p.permission as Permission),
    userCount: Number(counts.find((c) => c.roleId === r.id)?.n ?? 0),
  }));
}

export const roleInput = z.object({
  id: z.string().uuid().optional(),
  key: z
    .string()
    .trim()
    .regex(/^[a-z0-9_]{2,40}$/, "Lowercase letters, numbers and underscores"),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).default(""),
  permissions: z
    .array(z.enum(ALL_PERMISSIONS as [Permission, ...Permission[]]))
    .max(ALL_PERMISSIONS.length),
});

export async function saveRole(actor: Actor, input: z.input<typeof roleInput>) {
  if (!hasPermission(actor.permissions, "roles.manage")) throw forbidden();
  const { id, permissions, ...d } = roleInput.parse(input);
  try {
    return await db().transaction(async (tx) => {
      let roleId = id;
      if (id) {
        const [cur] = await tx.select().from(roles).where(eq(roles.id, id));
        if (!cur) throw new AppError("NOT_FOUND", "Role not found.");
        if (cur.key === "super_admin")
          throw new AppError("FORBIDDEN", "The Super Admin role always has every permission.");
        await tx
          .update(roles)
          .set({
            name: d.name,
            description: d.description,
            updatedAt: new Date(),
            ...(cur.isSystem ? {} : { key: d.key }),
          })
          .where(eq(roles.id, id));
      } else {
        const [row] = await tx.insert(roles).values(d).returning();
        roleId = row!.id;
      }
      await tx.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId!));
      const uniq = [...new Set(permissions)];
      if (uniq.length)
        await tx
          .insert(rolePermissions)
          .values(uniq.map((permission) => ({ roleId: roleId!, permission })));
      await audit(
        actor,
        {
          action: id ? "role.updated" : "role.created",
          entityType: "role",
          entityId: roleId!,
          summary: d.name,
          metadata: { permissions: uniq },
        },
        tx,
      );
      return { id: roleId! };
    });
  } catch (e) {
    if (isUniqueViolation(e))
      throw new AppError("CONFLICT", "A role with that key already exists.", {
        key: "Already in use",
      });
    throw e;
  }
}

export async function deleteRole(actor: Actor, id: string) {
  if (!hasPermission(actor.permissions, "roles.manage")) throw forbidden();
  const [r] = await db().select().from(roles).where(eq(roles.id, id));
  if (!r) throw new AppError("NOT_FOUND", "Role not found.");
  if (r.isSystem) throw new AppError("CONFLICT", "Built-in roles cannot be deleted.");
  const [{ n } = { n: 0 }] = await db()
    .select({ n: count() })
    .from(users)
    .where(eq(users.roleId, id));
  if (n) throw new AppError("CONFLICT", "Move the users in this role to another role first.");
  await db().delete(roles).where(eq(roles.id, id));
  await audit(actor, { action: "role.deleted", entityType: "role", entityId: id, summary: r.name });
}

export async function listUsers() {
  const rows = await db()
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      isActive: users.isActive,
      lastLoginAt: users.lastLoginAt,
      mfaEnabledAt: users.mfaEnabledAt,
      createdAt: users.createdAt,
      roleId: roles.id,
      roleKey: roles.key,
      roleName: roles.name,
    })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .orderBy(asc(users.name));
  return rows.map(({ mfaEnabledAt, ...r }) => ({
    ...r,
    mfaEnabled: !!mfaEnabledAt,
    lastLoginAt: r.lastLoginAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
  }));
}

async function roleById(id: string) {
  const [r] = await db().select().from(roles).where(eq(roles.id, id));
  if (!r) throw new AppError("VALIDATION", "Choose a valid role.", { roleId: "Invalid role" });
  return r;
}

/** Only a Super Admin may grant or remove the Super Admin role. */
function assertCanGrant(actor: Actor, roleKey: string) {
  if (roleKey === "super_admin" && actor.roleKey !== "super_admin")
    throw new AppError("FORBIDDEN", "Only a Super Admin can grant the Super Admin role.");
}

export const createUserInput = z.object({
  email: z.string().trim().email().max(200),
  name: z.string().trim().min(2).max(120),
  roleId: z.string().uuid(),
  password: z.string().min(1).max(200),
});

export async function createUser(actor: Actor, input: z.input<typeof createUserInput>) {
  if (!hasPermission(actor.permissions, "users.manage")) throw forbidden();
  const d = createUserInput.parse(input);
  const problem = passwordProblem(d.password);
  if (problem) throw new AppError("VALIDATION", problem, { password: problem });
  const role = await roleById(d.roleId);
  assertCanGrant(actor, role.key);
  try {
    const [row] = await db()
      .insert(users)
      .values({
        email: d.email.toLowerCase(),
        name: d.name,
        roleId: role.id,
        passwordHash: await hashPassword(d.password),
      })
      .returning({ id: users.id });
    await audit(actor, {
      action: "user.created",
      entityType: "user",
      entityId: row!.id,
      summary: `${d.name} (${role.name})`,
    });
    return row!;
  } catch (e) {
    if (isUniqueViolation(e))
      throw new AppError("CONFLICT", "A user with that email already exists.", {
        email: "Already in use",
      });
    throw e;
  }
}

export const updateUserInput = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2).max(120),
  roleId: z.string().uuid(),
  isActive: z.boolean(),
});

async function activeSuperAdmins() {
  const [{ n } = { n: 0 }] = await db()
    .select({ n: count() })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .where(and(eq(roles.key, "super_admin"), eq(users.isActive, true)));
  return Number(n);
}

export async function updateUser(actor: Actor, input: z.input<typeof updateUserInput>) {
  if (!hasPermission(actor.permissions, "users.manage")) throw forbidden();
  const d = updateUserInput.parse(input);
  const [cur] = await db()
    .select({ u: users, roleKey: roles.key })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .where(eq(users.id, d.id));
  if (!cur) throw new AppError("NOT_FOUND", "User not found.");
  const role = await roleById(d.roleId);
  if (cur.roleKey === "super_admin" || role.key === "super_admin")
    assertCanGrant(actor, "super_admin");
  if (d.id === actor.id && (!d.isActive || role.id !== cur.u.roleId))
    throw new AppError("CONFLICT", "You cannot deactivate yourself or change your own role.");
  const losingSuper =
    cur.roleKey === "super_admin" && cur.u.isActive && (role.key !== "super_admin" || !d.isActive);
  if (losingSuper && (await activeSuperAdmins()) <= 1)
    throw new AppError("CONFLICT", "At least one active Super Admin is required.");
  await db()
    .update(users)
    .set({ name: d.name, roleId: role.id, isActive: d.isActive, updatedAt: new Date() })
    .where(eq(users.id, d.id));
  if (!d.isActive || role.id !== cur.u.roleId) await revokeUserSessions(d.id);
  await audit(actor, {
    action:
      !d.isActive && cur.u.isActive
        ? "user.deactivated"
        : d.isActive && !cur.u.isActive
          ? "user.activated"
          : "user.updated",
    entityType: "user",
    entityId: d.id,
    summary: `${d.name} (${role.name})`,
  });
}

// ───────────── audit log ─────────────

export const auditQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(10).max(100).default(50),
  q: z.string().trim().max(120).optional(),
  entityType: z.string().trim().max(40).optional(),
});

export async function listAudit(input: z.input<typeof auditQuery>): Promise<
  Paged<{
    id: string;
    action: string;
    entityType: string;
    entityId: string | null;
    summary: string;
    actorEmail: string | null;
    createdAt: string;
  }>
> {
  const q = auditQuery.parse(input);
  const where = and(
    q.entityType ? eq(auditLogs.entityType, q.entityType) : undefined,
    q.q
      ? or(
          ilike(auditLogs.summary, `%${q.q}%`),
          ilike(auditLogs.action, `%${q.q}%`),
          ilike(auditLogs.actorEmail, `%${q.q}%`),
        )
      : undefined,
  );
  const [rows, [total]] = await Promise.all([
    db()
      .select()
      .from(auditLogs)
      .where(where)
      .orderBy(desc(auditLogs.createdAt))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize),
    db().select({ n: count() }).from(auditLogs).where(where),
  ]);
  return {
    items: rows.map((r) => ({
      id: r.id,
      action: r.action,
      entityType: r.entityType,
      entityId: r.entityId,
      summary: r.summary,
      actorEmail: r.actorEmail,
      createdAt: r.createdAt.toISOString(),
    })),
    total: total?.n ?? 0,
    page: q.page,
    pageSize: q.pageSize,
  };
}

export async function auditEntityTypes(): Promise<string[]> {
  const rows = await db()
    .selectDistinct({ t: auditLogs.entityType })
    .from(auditLogs)
    .orderBy(sql`1`);
  return rows.map((r) => r.t);
}
