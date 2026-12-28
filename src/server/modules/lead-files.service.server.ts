/** Files a visitor attaches to an enquiry. Private: read only through a permission-checked route. */
import { timingSafeEqual } from "node:crypto";
import { and, asc, count, eq, isNull } from "drizzle-orm";
import { hasPermission } from "@/lib/permissions";
import type { Actor } from "../auth/types";
import { db } from "../db/client.server";
import { leadActivities, leadFiles, leads } from "../db/schema";
import { audit } from "../lib/audit.server";
import { hmacHex } from "../lib/crypto.server";
import { AppError, forbidden } from "../lib/errors";
import { sniffAttachment } from "../storage/file-sniff";
import { storage } from "../storage/storage.server";

export const MAX_LEAD_FILES = 6;
export const MAX_LEAD_FILE_BYTES = 10 * 1024 * 1024;
const TOKEN_MINUTES = 30;

/** Signed permission to attach files to one lead for a short time. The lead itself is already safe. */
export async function uploadTokenFor(leadId: string, now = Date.now()) {
  const body = `${leadId}.${now + TOKEN_MINUTES * 60_000}`;
  return `${body}.${await hmacHex(`lead-files:${body}`)}`;
}

async function leadFromToken(token: string) {
  const [leadId, exp, sig = ""] = token.split(".");
  const good = await hmacHex(`lead-files:${leadId}.${exp}`);
  const ok =
    sig.length === good.length &&
    timingSafeEqual(Buffer.from(sig), Buffer.from(good)) &&
    Number(exp) > Date.now();
  if (!ok || !leadId)
    throw new AppError(
      "FORBIDDEN",
      "The time to add files has passed. Your enquiry is safe; please send files by reply.",
    );
  return leadId;
}

export async function attachLeadFile(token: string, file: { name: string; bytes: Uint8Array }) {
  const leadId = await leadFromToken(token);
  if (!file.bytes.byteLength) throw new AppError("VALIDATION", "The file is empty.");
  if (file.bytes.byteLength > MAX_LEAD_FILE_BYTES)
    throw new AppError("VALIDATION", "Files must be 10 MB or smaller.");
  const info = sniffAttachment(file.bytes);
  if (!info) throw new AppError("VALIDATION", "Please attach JPEG, PNG, WebP or PDF files.");
  const [n] = await db().select({ n: count() }).from(leadFiles).where(eq(leadFiles.leadId, leadId));
  if ((n?.n ?? 0) >= MAX_LEAD_FILES)
    throw new AppError("VALIDATION", `You can attach up to ${MAX_LEAD_FILES} files.`);
  const id = crypto.randomUUID();
  const storageKey = `leads/${leadId}/${id}.${info.ext}`;
  const base = file.name
    .replace(/\.[^.]*$/, "")
    .replace(/[^\w\- ]+/g, "")
    .trim()
    .slice(0, 80);
  const filename = `${base || "attachment"}.${info.ext}`;
  await storage().put(storageKey, file.bytes, info.mime);
  try {
    await db().transaction(async (tx) => {
      await tx.insert(leadFiles).values({
        id,
        leadId,
        storageKey,
        filename,
        mimeType: info.mime,
        sizeBytes: file.bytes.byteLength,
      });
      await tx.insert(leadActivities).values({ leadId, type: "file_added", toValue: filename });
    });
  } catch (e) {
    await storage()
      .delete(storageKey)
      .catch(() => {});
    throw e;
  }
  return { filename };
}

export async function filesForLead(leadId: string) {
  return db()
    .select({
      id: leadFiles.id,
      filename: leadFiles.filename,
      mimeType: leadFiles.mimeType,
      sizeBytes: leadFiles.sizeBytes,
    })
    .from(leadFiles)
    .where(eq(leadFiles.leadId, leadId))
    .orderBy(asc(leadFiles.createdAt));
}

export async function readLeadFile(actor: Actor, id: string) {
  const all = hasPermission(actor.permissions, "leads.read_all");
  if (!all && !hasPermission(actor.permissions, "leads.read_assigned")) throw forbidden();
  const [row] = await db()
    .select({ f: leadFiles, assignedToId: leads.assignedToId, reference: leads.reference })
    .from(leadFiles)
    .innerJoin(leads, eq(leads.id, leadFiles.leadId))
    .where(and(eq(leadFiles.id, id), isNull(leads.deletedAt)));
  if (!row || (!all && row.assignedToId !== actor.id))
    throw new AppError("NOT_FOUND", "File not found.");
  const obj = await storage().get(row.f.storageKey);
  if (!obj) throw new AppError("NOT_FOUND", "File not found.");
  await audit(actor, {
    action: "lead.file_viewed",
    entityType: "lead",
    entityId: row.f.leadId,
    summary: `${row.reference}: ${row.f.filename}`,
  });
  return { body: obj.body, mimeType: row.f.mimeType, filename: row.f.filename };
}
