/**
 * Field specifications for structured content blocks. One spec drives:
 *   - server-side validation (Zod schema built by `schemaFor`)
 *   - the generic admin editor (src/components/admin/BlockEditor.tsx)
 *   - default-merging when a stored value is missing a field
 */
import { z } from "zod";

export type FieldSpec =
  | {
      type: "text";
      key: string;
      label: string;
      multiline?: boolean;
      max?: number;
      help?: string;
      path?: boolean;
    }
  | { type: "image"; key: string; label: string; help?: string }
  | { type: "number"; key: string; label: string; help?: string; min: number; max: number }
  | { type: "boolean"; key: string; label: string; help?: string }
  | { type: "list"; key: string; label: string; help?: string; max?: number }
  | { type: "items"; key: string; label: string; help?: string; fields: FieldSpec[]; max?: number };

export type BlockSpec = {
  key: string;
  label: string;
  group: "Site" | "Pages" | "Shared sections";
  description?: string;
  fields: FieldSpec[];
};

/** "living" (bundled asset) or "media:<uuid>" (uploaded). */
export const imageRefSchema = z
  .string()
  .max(80)
  .regex(/^(media:[0-9a-f-]{36}|[a-zA-Z][a-zA-Z0-9]*)$/, "Choose an image from the media library");

const internalPath = z
  .string()
  .max(200)
  .regex(/^\/[a-z0-9\-/]*$/i, "Use an internal path such as /about");

function fieldSchema(f: FieldSpec): z.ZodTypeAny {
  switch (f.type) {
    case "text": {
      const s = z
        .string()
        .trim()
        .max(f.max ?? (f.multiline ? 4000 : 300));
      return f.path ? internalPath : s;
    }
    case "image":
      return imageRefSchema;
    case "number":
      return z.number().min(f.min).max(f.max);
    case "boolean":
      return z.boolean();
    case "list":
      return z.array(z.string().trim().min(1).max(300)).max(f.max ?? 40);
    case "items":
      return z.array(schemaFor(f.fields)).max(f.max ?? 40);
  }
}

export function schemaFor(fields: FieldSpec[]) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const f of fields) shape[f.key] = fieldSchema(f);
  return z.object(shape).strict();
}

/** Fill missing top-level fields from defaults so older stored values keep rendering. */
export function mergeWithDefaults<T extends Record<string, unknown>>(
  stored: Record<string, unknown> | undefined,
  defaults: T,
): T {
  if (!stored) return defaults;
  const out: Record<string, unknown> = { ...defaults };
  for (const k of Object.keys(defaults)) {
    const v = stored[k];
    if (v !== undefined && v !== null) out[k] = v;
  }
  return out as T;
}
