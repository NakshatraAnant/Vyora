import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button, IconBtn, swap } from "./ui";

/** An ordered list of small forms: phases, challenges, comparisons, sections, questions. */
export function Repeater<T>({
  label,
  help,
  items,
  onChange,
  empty,
  max,
  addLabel,
  children,
}: {
  label: string;
  help?: string | undefined;
  items: T[];
  onChange: (v: T[]) => void;
  empty: T;
  max: number;
  addLabel: string;
  children: (item: T, set: (patch: Partial<T>) => void, index: number) => ReactNode;
}) {
  return (
    <fieldset className="rounded-sm border border-border p-4">
      <legend className="px-1 text-sm font-medium">{label}</legend>
      {help && <p className="mb-3 text-xs text-muted-foreground">{help}</p>}
      <ol className="space-y-4">
        {items.map((it, i) => (
          <li key={i} className="rounded-sm border border-border bg-background p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs text-muted-foreground">{i + 1}</span>
              <div className="flex gap-1">
                <IconBtn
                  label="Move up"
                  disabled={i === 0}
                  onClick={() => onChange(swap(items, i, i - 1))}
                >
                  <ChevronUp className="h-3.5 w-3.5" />
                </IconBtn>
                <IconBtn
                  label="Move down"
                  disabled={i === items.length - 1}
                  onClick={() => onChange(swap(items, i, i + 1))}
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </IconBtn>
                <IconBtn label="Remove" onClick={() => onChange(items.filter((_, j) => j !== i))}>
                  <Trash2 className="h-3.5 w-3.5" />
                </IconBtn>
              </div>
            </div>
            <div className="space-y-4">
              {children(
                it,
                (patch) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x))),
                i,
              )}
            </div>
          </li>
        ))}
      </ol>
      {items.length < max && (
        <Button
          variant="secondary"
          className={items.length ? "mt-4" : ""}
          onClick={() => onChange([...items, empty])}
        >
          <Plus className="h-3.5 w-3.5" /> {addLabel}
        </Button>
      )}
    </fieldset>
  );
}
