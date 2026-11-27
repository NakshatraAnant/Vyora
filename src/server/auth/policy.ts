/** Request-independent authorisation rules (safe to use from services and tests). */
import { hasPermission } from "@/lib/permissions";
import { AppError } from "../lib/errors";
import type { Actor } from "./types";

/** Moving content into "published" (or out of it) needs content.publish; editing drafts does not. */
export function assertPublishAllowed(actor: Actor, prev: string | null | undefined, next: string) {
  const touchesPublished = next === "published" || prev === "published";
  if (touchesPublished && prev !== next && !hasPermission(actor.permissions, "content.publish"))
    throw new AppError(
      "FORBIDDEN",
      "You can save drafts, but publishing needs the content.publish permission.",
    );
}
