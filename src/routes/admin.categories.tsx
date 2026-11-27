import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { adminSaveTerm, adminTerms } from "@/functions/admin-content";
import { slugify } from "@/lib/validation";
import { useSave } from "@/components/admin/forms";
import { Button, Card, inputCls, PageHeader } from "@/components/admin/ui";
import { useCan } from "@/components/admin/session";

export const Route = createFileRoute("/admin/categories")({ component: Categories });

const TAXONOMIES = [
  { key: "project_category", label: "Project categories", perm: "portfolio.write" },
  { key: "article_category", label: "Article categories", perm: "insights.write" },
  { key: "material_category", label: "Material categories", perm: "materials.write" },
] as const;

function Categories() {
  return (
    <>
      <PageHeader
        title="Categories"
        description="Filters on the public Projects and Insights pages use these categories (and their order)."
      />
      <div className="grid gap-6 lg:grid-cols-3">
        {TAXONOMIES.map((t) => (
          <TermList key={t.key} taxonomy={t.key} label={t.label} perm={t.perm} />
        ))}
      </div>
    </>
  );
}

type T = { id?: string; label: string; slug: string; sortOrder: number };
function TermList({
  taxonomy,
  label,
  perm,
}: {
  taxonomy: (typeof TAXONOMIES)[number]["key"];
  label: string;
  perm: (typeof TAXONOMIES)[number]["perm"];
}) {
  const can = useCan();
  const q = useQuery({
    queryKey: ["admin", "terms", taxonomy],
    queryFn: () => adminTerms({ data: { taxonomy } }),
  });
  const [editing, setEditing] = useState<T | null>(null);
  const save = useSave({
    save: (d: T) => adminSaveTerm({ data: { ...d, taxonomy } }),
    invalidate: [["admin", "terms", taxonomy]],
    isNew: false,
    label: "Category",
  });
  return (
    <Card
      title={label}
      actions={
        can(perm) && (
          <Button
            variant="secondary"
            onClick={() =>
              setEditing({ label: "", slug: "", sortOrder: ((q.data?.length ?? 0) + 1) * 10 })
            }
          >
            Add
          </Button>
        )
      }
    >
      {editing && (
        <div className="mb-4 space-y-2 rounded-sm border border-border p-3">
          <input
            className={inputCls}
            placeholder="Label"
            value={editing.label}
            onChange={(e) =>
              setEditing({
                ...editing,
                label: e.target.value,
                ...(editing.id ? {} : { slug: slugify(e.target.value) }),
              })
            }
            aria-label="Label"
          />
          <div className="flex gap-2">
            <input
              className={inputCls}
              placeholder="slug"
              value={editing.slug}
              onChange={(e) => setEditing({ ...editing, slug: slugify(e.target.value) })}
              aria-label="Slug"
            />
            <input
              type="number"
              className={`${inputCls} w-24`}
              value={editing.sortOrder}
              onChange={(e) => setEditing({ ...editing, sortOrder: Number(e.target.value) })}
              aria-label="Order"
            />
          </div>
          {Object.values(save.errors)[0] && (
            <p className="text-xs text-destructive">{Object.values(save.errors)[0]}</p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              loading={save.isPending}
              onClick={() => save.mutate(editing, { onSuccess: () => setEditing(null) })}
            >
              Save
            </Button>
          </div>
        </div>
      )}
      <ul className="divide-y divide-border text-sm">
        {q.data?.map((t) => (
          <li key={t.id} className="flex items-center justify-between py-2">
            <span>
              {t.label}{" "}
              <span className="text-xs text-muted-foreground">
                /{t.slug} · {t.sortOrder}
              </span>
            </span>
            {can(perm) && (
              <button
                type="button"
                className="text-xs underline"
                onClick={() => setEditing({ ...t })}
              >
                Edit
              </button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
