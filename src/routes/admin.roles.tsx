import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { adminDeleteRole, adminRoles, adminSaveRole } from "@/functions/admin-ops";
import { decodeError } from "@/lib/client-errors";
import { PERMISSION_GROUPS, PERMISSIONS, type Permission } from "@/lib/permissions";
import { slugify } from "@/lib/validation";
import { Button, Card, ErrorNote, Loading, PageHeader, TextInput } from "@/components/admin/ui";
import { useCan } from "@/components/admin/session";

export const Route = createFileRoute("/admin/roles")({ component: Roles });

type R = {
  id?: string;
  key: string;
  name: string;
  description: string;
  permissions: Permission[];
  isSystem?: boolean;
};

function Roles() {
  const can = useCan();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "roles"], queryFn: () => adminRoles() });
  const [editing, setEditing] = useState<R | null>(null);
  const save = useMutation({
    mutationFn: (r: R) =>
      adminSaveRole({
        data: {
          ...(r.id ? { id: r.id } : {}),
          key: r.key,
          name: r.name,
          description: r.description,
          permissions: r.permissions,
        },
      }),
    onSuccess: async () => {
      toast.success("Role saved. Members get the new permissions on their next request.");
      setEditing(null);
      await qc.invalidateQueries({ queryKey: ["admin", "roles"] });
    },
    onError: (e) => toast.error(decodeError(e).message),
  });
  const del = useMutation({
    mutationFn: (id: string) => adminDeleteRole({ data: { id } }),
    onSuccess: async () => {
      toast.success("Role deleted");
      setEditing(null);
      await qc.invalidateQueries({ queryKey: ["admin", "roles"] });
    },
    onError: (e) => toast.error(decodeError(e).message),
  });
  const manage = can("roles.manage");
  return (
    <>
      <PageHeader
        title="Roles & permissions"
        description="Permissions are enforced on the server for every action; the admin interface only hides what a role cannot use."
        actions={
          manage && (
            <Button
              onClick={() =>
                setEditing({ key: "", name: "", description: "", permissions: ["dashboard.view"] })
              }
            >
              <Plus className="h-3.5 w-3.5" /> New role
            </Button>
          )
        }
      />
      {q.isLoading && <Loading />}
      {q.error && <ErrorNote error={q.error} />}
      {editing && (
        <Card title={editing.id ? `Edit ${editing.name}` : "New role"} className="mb-6">
          <div className="grid gap-4 md:grid-cols-3">
            <TextInput
              label="Name"
              value={editing.name}
              onChange={(v) =>
                setEditing({
                  ...editing,
                  name: v,
                  ...(editing.id ? {} : { key: slugify(v).replace(/-/g, "_") }),
                })
              }
            />
            <TextInput
              label="Key"
              value={editing.key}
              disabled={!!editing.isSystem}
              onChange={(v) => setEditing({ ...editing, key: v })}
            />
            <TextInput
              label="Description"
              value={editing.description}
              onChange={(v) => setEditing({ ...editing, description: v })}
            />
          </div>
          <div className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {PERMISSION_GROUPS.map((g) => (
              <fieldset key={g.label}>
                <legend className="mb-2 text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  {g.label}
                </legend>
                {g.permissions.map((p) => (
                  <label key={p} className="flex items-start gap-2 py-1 text-sm">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={editing.permissions.includes(p)}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          permissions: e.target.checked
                            ? [...editing.permissions, p]
                            : editing.permissions.filter((x) => x !== p),
                        })
                      }
                    />
                    <span>
                      {PERMISSIONS[p]}
                      <span className="block font-mono text-[0.65rem] text-muted-foreground">
                        {p}
                      </span>
                    </span>
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
          <div className="mt-4 flex justify-between gap-2">
            <div>
              {editing.id && !editing.isSystem && (
                <Button
                  variant="danger"
                  loading={del.isPending}
                  onClick={() => window.confirm("Delete this role?") && del.mutate(editing.id!)}
                >
                  Delete role
                </Button>
              )}
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button loading={save.isPending} onClick={() => save.mutate(editing)}>
                Save role
              </Button>
            </div>
          </div>
        </Card>
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {q.data?.map((r) => (
          <Card
            key={r.id}
            title={r.name}
            actions={
              manage &&
              r.key !== "super_admin" && (
                <Button
                  variant="secondary"
                  onClick={() =>
                    setEditing({
                      id: r.id,
                      key: r.key,
                      name: r.name,
                      description: r.description,
                      permissions: r.permissions,
                      isSystem: r.isSystem,
                    })
                  }
                >
                  Edit
                </Button>
              )
            }
          >
            <p className="text-sm text-muted-foreground">{r.description}</p>
            <p className="mt-3 text-xs text-muted-foreground">
              {r.userCount} user{r.userCount === 1 ? "" : "s"} ·{" "}
              {r.key === "super_admin"
                ? "all permissions (fixed)"
                : `${r.permissions.length} permissions`}
            </p>
          </Card>
        ))}
      </div>
    </>
  );
}
