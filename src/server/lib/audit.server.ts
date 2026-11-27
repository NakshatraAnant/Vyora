/** Append-only audit trail of administrative actions. */
import { db, type Tx } from "../db/client.server";
import { auditLogs } from "../db/schema";
import type { Actor } from "../auth/types";

export type AuditInput = {
  action: string; // e.g. "lead.status_changed", "project.published"
  entityType: string;
  entityId?: string | null;
  summary?: string;
  metadata?: Record<string, unknown>;
};

export async function audit(actor: Actor | null, input: AuditInput, tx?: Tx) {
  await (tx ?? db()).insert(auditLogs).values({
    actorUserId: actor?.id ?? null,
    actorEmail: actor?.email ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    summary: input.summary ?? "",
    metadata: input.metadata ?? {},
    ipHash: actor?.ipHash ?? null,
  });
}
