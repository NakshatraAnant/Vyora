import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { adminLeadMeta, adminSaveLeadStatus } from "@/functions/admin-ops";
import { decodeError } from "@/lib/client-errors";
import { slugify } from "@/lib/validation";
import {
  Button,
  Card,
  ErrorNote,
  inputCls,
  Loading,
  PageHeader,
  Toggle,
} from "@/components/admin/ui";

export const Route = createFileRoute("/admin/leads/settings")({ component: Settings });

type S = {
  id?: string;
  key: string;
  label: string;
  sortOrder: number;
  isClosed: boolean;
  isWon: boolean;
  isDefault: boolean;
  isActive: boolean;
};

function Settings() {
  const qc = useQueryClient();
  const meta = useQuery({ queryKey: ["admin", "lead-meta"], queryFn: () => adminLeadMeta() });
  const [editing, setEditing] = useState<S | null>(null);
  const save = useMutation({
    mutationFn: (s: S) => adminSaveLeadStatus({ data: s }),
    onSuccess: async () => {
      toast.success("Stage saved");
      setEditing(null);
      await qc.invalidateQueries({ queryKey: ["admin", "lead-meta"] });
    },
    onError: (e) => toast.error(decodeError(e).message),
  });
  return (
    <>
      <PageHeader
        back={{ to: "/admin/leads", label: "Leads" }}
        title="Pipeline stages"
        description="Stages follow the blueprint's CRM process. Deactivate rather than delete stages that are in use; exactly one open stage is the default for new enquiries."
        actions={
          <Button
            onClick={() =>
              setEditing({
                key: "",
                label: "",
                sortOrder: (meta.data?.statuses.length ?? 0) * 10 + 10,
                isClosed: false,
                isWon: false,
                isDefault: false,
                isActive: true,
              })
            }
          >
            Add stage
          </Button>
        }
      />
      {meta.isLoading && <Loading />}
      {meta.error && <ErrorNote error={meta.error} />}
      {editing && (
        <Card title={editing.id ? "Edit stage" : "New stage"} className="mb-6">
          <div className="grid gap-4 md:grid-cols-3">
            <label className="text-xs uppercase tracking-[0.12em] text-muted-foreground">
              Label
              <input
                className={`${inputCls} mt-1`}
                value={editing.label}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    label: e.target.value,
                    ...(editing.id ? {} : { key: slugify(e.target.value).replace(/-/g, "_") }),
                  })
                }
              />
            </label>
            <label className="text-xs uppercase tracking-[0.12em] text-muted-foreground">
              Key
              <input
                className={`${inputCls} mt-1`}
                value={editing.key}
                onChange={(e) => setEditing({ ...editing, key: e.target.value })}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.12em] text-muted-foreground">
              Order
              <input
                type="number"
                className={`${inputCls} mt-1`}
                value={editing.sortOrder}
                onChange={(e) => setEditing({ ...editing, sortOrder: Number(e.target.value) })}
              />
            </label>
          </div>
          <div className="mt-4 flex flex-wrap gap-6">
            <Toggle
              label="Closed"
              help="Ends the pipeline"
              checked={editing.isClosed}
              onChange={(v) =>
                setEditing({ ...editing, isClosed: v, isWon: v ? editing.isWon : false })
              }
            />
            <Toggle
              label="Won"
              help="Counts as a booking"
              checked={editing.isWon}
              onChange={(v) =>
                setEditing({ ...editing, isWon: v, isClosed: v || editing.isClosed })
              }
            />
            <Toggle
              label="Default for new enquiries"
              checked={editing.isDefault}
              onChange={(v) => setEditing({ ...editing, isDefault: v })}
            />
            <Toggle
              label="Active"
              checked={editing.isActive}
              onChange={(v) => setEditing({ ...editing, isActive: v })}
            />
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button loading={save.isPending} onClick={() => save.mutate(editing)}>
              Save stage
            </Button>
          </div>
        </Card>
      )}
      {meta.data && (
        <ul className="divide-y divide-border rounded-sm border border-border bg-card">
          {meta.data.statuses.map((s) => (
            <li
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
            >
              <span className="w-10 text-xs text-muted-foreground">{s.sortOrder}</span>
              <span className="flex-1 font-medium">
                {s.label} <span className="font-mono text-xs text-muted-foreground">{s.key}</span>
              </span>
              <span className="flex gap-2 text-xs text-muted-foreground">
                {s.isDefault && <span>Default</span>}
                {s.isWon && <span>Won</span>}
                {s.isClosed && !s.isWon && <span>Closed</span>}
                {!s.isActive && <span>Inactive</span>}
              </span>
              <Button variant="secondary" onClick={() => setEditing({ ...s })}>
                Edit
              </Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
