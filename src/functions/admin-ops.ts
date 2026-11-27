/** Admin API: leads & enquiries, users & roles, audit log and dashboard. */
import { createServerFn } from "@tanstack/react-start";
import { count, desc, isNull } from "drizzle-orm";
import { z } from "zod";
import { hasPermission } from "@/lib/permissions";
import { issuePasswordReset } from "@/server/auth/auth.service.server";
import { db } from "@/server/db/client.server";
import { articles, auditLogs, portfolioProjects } from "@/server/db/schema";
import { env } from "@/server/env.server";
import { AppError } from "@/server/lib/errors";
import { guarded } from "@/server/lib/guard.server";
import {
  addLeadNote,
  assignableUsers,
  clearDuplicateFlag,
  createManualLead,
  deleteLead,
  getLead,
  leadListQuery,
  leadStats,
  leadUpdateInput,
  listLeads,
  listStatuses,
  LOST_REASONS,
  manualLeadInput,
  saveStatus,
  statusInput,
  updateLead,
  type LeadListQuery,
} from "@/server/modules/leads.service.server";
import {
  auditEntityTypes,
  auditQuery,
  createUser,
  createUserInput,
  deleteRole,
  listAudit,
  listRoles,
  listUsers,
  roleInput,
  saveRole,
  updateUser,
  updateUserInput,
} from "@/server/modules/users.service.server";

const LEAD_READ = ["leads.read_all", "leads.read_assigned"] as const;
const idInput = z.object({ id: z.string().uuid() });

// ───────── leads ─────────
export const adminLeads = createServerFn({ method: "GET" })
  .inputValidator((d: LeadListQuery) => d)
  .handler(({ data }) => guarded([...LEAD_READ], leadListQuery, data, (a, q) => listLeads(a, q)));

export const adminLead = createServerFn({ method: "GET" })
  .inputValidator((d: { id: string }) => d)
  .handler(({ data }) => guarded([...LEAD_READ], idInput, data, (a, d) => getLead(a, d.id)));

export const adminLeadMeta = createServerFn({ method: "GET" }).handler(() =>
  guarded([...LEAD_READ], z.unknown(), undefined, async (a) => ({
    statuses: (await listStatuses()).map((s) => ({
      id: s.id,
      key: s.key,
      label: s.label,
      isClosed: s.isClosed,
      isWon: s.isWon,
      isDefault: s.isDefault,
      isActive: s.isActive,
      sortOrder: s.sortOrder,
    })),
    assignees: hasPermission(a.permissions, "leads.assign") ? await assignableUsers() : [],
    lostReasons: [...LOST_REASONS],
  })),
);

export const adminUpdateLead = createServerFn({ method: "POST" })
  .inputValidator((d: z.input<typeof leadUpdateInput>) => d)
  .handler(({ data }) =>
    guarded(["leads.write"], leadUpdateInput, data, (a, d) => updateLead(a, d)),
  );

const noteInput = z.object({ leadId: z.string().uuid(), body: z.string().max(5000) });
export const adminAddLeadNote = createServerFn({ method: "POST" })
  .inputValidator((d: z.input<typeof noteInput>) => d)
  .handler(({ data }) =>
    guarded(["leads.write"], noteInput, data, async (a, d) => {
      await addLeadNote(a, d.leadId, d.body);
      return { ok: true };
    }),
  );

export const adminClearDuplicate = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => d)
  .handler(({ data }) =>
    guarded(["leads.write"], idInput, data, async (a, d) => {
      await clearDuplicateFlag(a, d.id);
      return { ok: true };
    }),
  );

export const adminDeleteLead = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => d)
  .handler(({ data }) =>
    guarded(["leads.delete"], idInput, data, async (a, d) => {
      await deleteLead(a, d.id);
      return { ok: true };
    }),
  );

export const adminCreateLead = createServerFn({ method: "POST" })
  .inputValidator((d: z.input<typeof manualLeadInput>) => d)
  .handler(({ data }) =>
    guarded(["leads.write"], manualLeadInput, data, (a, d) => createManualLead(a, d)),
  );

export const adminSaveLeadStatus = createServerFn({ method: "POST" })
  .inputValidator((d: z.input<typeof statusInput>) => d)
  .handler(({ data }) =>
    guarded(["leads.configure"], statusInput, data, async (a, d) => ({
      id: (await saveStatus(a, d)).id,
    })),
  );

// ───────── users & roles ─────────
export const adminUsers = createServerFn({ method: "GET" }).handler(() =>
  guarded(["users.read", "users.manage"], z.unknown(), undefined, () => listUsers()),
);
export const adminRoles = createServerFn({ method: "GET" }).handler(() =>
  guarded(["users.read", "users.manage", "roles.manage"], z.unknown(), undefined, async () =>
    (await listRoles()).map((r) => ({
      id: r.id,
      key: r.key,
      name: r.name,
      description: r.description,
      isSystem: r.isSystem,
      permissions: r.permissions,
      userCount: r.userCount,
    })),
  ),
);
export const adminCreateUser = createServerFn({ method: "POST" })
  .inputValidator((d: z.input<typeof createUserInput>) => d)
  .handler(({ data }) =>
    guarded(["users.manage"], createUserInput, data, (a, d) => createUser(a, d)),
  );
export const adminUpdateUser = createServerFn({ method: "POST" })
  .inputValidator((d: z.input<typeof updateUserInput>) => d)
  .handler(({ data }) =>
    guarded(["users.manage"], updateUserInput, data, async (a, d) => {
      await updateUser(a, d);
      return { ok: true };
    }),
  );
export const adminIssueReset = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => d)
  .handler(({ data }) =>
    guarded(["users.manage"], idInput, data, async (a, d) => {
      const users = await listUsers();
      const target = users.find((u) => u.id === d.id);
      if (!target) throw new AppError("NOT_FOUND", "User not found.");
      if (target.roleKey === "super_admin" && a.roleKey !== "super_admin")
        throw new AppError("FORBIDDEN", "Only a Super Admin can reset a Super Admin's password.");
      const r = await issuePasswordReset(a, d.id);
      return {
        url: `${env().SITE_URL}/admin/reset?token=${encodeURIComponent(r.token)}`,
        expiresInMinutes: r.expiresInMinutes,
      };
    }),
  );
export const adminSaveRole = createServerFn({ method: "POST" })
  .inputValidator((d: z.input<typeof roleInput>) => d)
  .handler(({ data }) => guarded(["roles.manage"], roleInput, data, (a, d) => saveRole(a, d)));
export const adminDeleteRole = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => d)
  .handler(({ data }) =>
    guarded(["roles.manage"], idInput, data, async (a, d) => {
      await deleteRole(a, d.id);
      return { ok: true };
    }),
  );

// ───────── audit ─────────
export const adminAudit = createServerFn({ method: "GET" })
  .inputValidator((d: z.input<typeof auditQuery>) => d)
  .handler(({ data }) => guarded(["audit.read"], auditQuery, data, (_a, q) => listAudit(q)));
export const adminAuditTypes = createServerFn({ method: "GET" }).handler(() =>
  guarded(["audit.read"], z.unknown(), undefined, () => auditEntityTypes()),
);

// ───────── dashboard ─────────
export const adminDashboard = createServerFn({ method: "GET" }).handler(() =>
  guarded(["dashboard.view"], z.unknown(), undefined, async (a) => {
    const canLeads =
      hasPermission(a.permissions, "leads.read_all") ||
      hasPermission(a.permissions, "leads.read_assigned");
    const canContent = hasPermission(a.permissions, "content.read");
    const [leads, recent, content, activity] = await Promise.all([
      canLeads ? leadStats(a) : Promise.resolve(null),
      canLeads ? listLeads(a, { page: 1, pageSize: 6, sort: "newest" }) : Promise.resolve(null),
      canContent
        ? Promise.all([
            db()
              .select({ status: portfolioProjects.publicationStatus, n: count() })
              .from(portfolioProjects)
              .where(isNull(portfolioProjects.deletedAt))
              .groupBy(portfolioProjects.publicationStatus),
            db()
              .select({ status: articles.publicationStatus, n: count() })
              .from(articles)
              .where(isNull(articles.deletedAt))
              .groupBy(articles.publicationStatus),
          ]).then(([p, ar]) => ({
            projects: Object.fromEntries(p.map((r) => [r.status, Number(r.n)])),
            articles: Object.fromEntries(ar.map((r) => [r.status, Number(r.n)])),
          }))
        : Promise.resolve(null),
      hasPermission(a.permissions, "audit.read")
        ? db().select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(8)
        : Promise.resolve([]),
    ]);
    return {
      leads,
      recentLeads: recent?.items ?? [],
      content,
      activity: activity.map((r) => ({
        id: r.id,
        summary: r.summary,
        action: r.action,
        actorEmail: r.actorEmail,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }),
);
