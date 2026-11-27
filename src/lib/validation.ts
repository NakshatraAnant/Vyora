/** Validation schemas shared by the admin UI and server functions. */
import { z } from "zod";

export const uuid = z.string().uuid();
export const slugSchema = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens");
export const publicationStatus = z.enum(["draft", "published", "archived"]);
export const stringList = (max = 40) =>
  z.array(z.string().trim().min(1).max(300)).max(max).default([]);
export const optionalUuid = z.string().uuid().nullable().default(null);

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(25),
  q: z.string().trim().max(120).optional(),
});

export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

export type Paged<T> = { items: T[]; total: number; page: number; pageSize: number };

/** JSON-serialisable value (for structured content crossing the server-function boundary). */
export type Json = string | number | boolean | null | Json[] | { [k: string]: Json };
