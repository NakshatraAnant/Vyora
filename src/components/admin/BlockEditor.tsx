/** Generic editor for structured content blocks, rendered from the block's FieldSpec. */
import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import type { FieldSpec } from "@/content/fields";
import type { Json } from "@/lib/validation";
import { MediaRefField } from "./MediaPicker";
import { Button, IconBtn, ListInput, swap, TextInput, Toggle } from "./ui";

type Obj = Record<string, Json>;

function emptyFor(fields: FieldSpec[]): Obj {
  const o: Obj = {};
  for (const f of fields)
    o[f.key] =
      f.type === "list" || f.type === "items"
        ? []
        : f.type === "image"
          ? "living"
          : f.type === "number"
            ? f.min
            : f.type === "boolean"
              ? false
              : "";
  return o;
}

export function BlockFields({
  fields,
  value,
  onChange,
  errors,
  prefix = "",
}: {
  fields: FieldSpec[];
  value: Obj;
  onChange: (v: Obj) => void;
  errors: Record<string, string>;
  prefix?: string;
}) {
  const set = (k: string, v: Json) => onChange({ ...value, [k]: v });
  return (
    <div className="space-y-5">
      {fields.map((f) => {
        const err = errors[prefix + f.key];
        const v = value[f.key];
        switch (f.type) {
          case "text":
            return (
              <TextInput
                key={f.key}
                label={f.label}
                value={typeof v === "string" ? v : ""}
                onChange={(x) => set(f.key, x)}
                multiline={!!f.multiline}
                rows={f.multiline ? 4 : undefined}
                help={f.help}
                error={err}
                maxLength={f.max}
              />
            );
          case "image":
            return (
              <MediaRefField
                key={f.key}
                label={f.label}
                value={typeof v === "string" ? v : ""}
                onChange={(x) => set(f.key, x)}
                help={f.help}
              />
            );
          case "number":
            return (
              <TextInput
                key={f.key}
                label={f.label}
                type="number"
                value={typeof v === "number" ? String(v) : ""}
                onChange={(x) => set(f.key, x === "" ? null : Number(x))}
                help={f.help}
                error={err}
              />
            );
          case "boolean":
            return (
              <Toggle
                key={f.key}
                label={f.label}
                checked={v === true}
                onChange={(x) => set(f.key, x)}
                {...(f.help ? { help: f.help } : {})}
              />
            );
          case "list":
            return (
              <ListInput
                key={f.key}
                label={f.label}
                value={Array.isArray(v) ? (v as string[]) : []}
                onChange={(x) => set(f.key, x)}
                help={f.help}
                error={err}
              />
            );
          case "items": {
            const items = (Array.isArray(v) ? v : []) as Obj[];
            return (
              <fieldset key={f.key} className="rounded-sm border border-border p-4">
                <legend className="px-1 text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  {f.label}
                </legend>
                {f.help && <p className="mb-3 text-xs text-muted-foreground">{f.help}</p>}
                {err && (
                  <p role="alert" className="mb-3 text-xs text-destructive">
                    {err}
                  </p>
                )}
                <ol className="space-y-4">
                  {items.map((it, i) => (
                    <li key={i} className="rounded-sm border border-border bg-background p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">#{i + 1}</span>
                        <div className="flex gap-1">
                          <IconBtn
                            label="Move up"
                            disabled={i === 0}
                            onClick={() => set(f.key, swap(items, i, i - 1))}
                          >
                            <ChevronUp className="h-3.5 w-3.5" />
                          </IconBtn>
                          <IconBtn
                            label="Move down"
                            disabled={i === items.length - 1}
                            onClick={() => set(f.key, swap(items, i, i + 1))}
                          >
                            <ChevronDown className="h-3.5 w-3.5" />
                          </IconBtn>
                          <IconBtn
                            label="Remove"
                            onClick={() =>
                              set(
                                f.key,
                                items.filter((_, j) => j !== i),
                              )
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </IconBtn>
                        </div>
                      </div>
                      <BlockFields
                        fields={f.fields}
                        value={it}
                        errors={errors}
                        prefix={`${prefix}${f.key}.${i}.`}
                        onChange={(nv) =>
                          set(
                            f.key,
                            items.map((x, j) => (j === i ? nv : x)),
                          )
                        }
                      />
                    </li>
                  ))}
                </ol>
                {(f.max === undefined || items.length < f.max) && (
                  <Button
                    variant="secondary"
                    className="mt-4"
                    onClick={() => set(f.key, [...items, emptyFor(f.fields)])}
                  >
                    <Plus className="h-3.5 w-3.5" /> Add
                  </Button>
                )}
              </fieldset>
            );
          }
        }
      })}
    </div>
  );
}
