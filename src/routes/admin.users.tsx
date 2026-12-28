import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Copy, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  adminCreateUser,
  adminIssueReset,
  adminResetMfa,
  adminRoles,
  adminUpdateUser,
  adminUsers,
} from "@/functions/admin-ops";
import { decodeError } from "@/lib/client-errors";
import {
  Badge,
  Button,
  Card,
  ErrorNote,
  fmtDate,
  Loading,
  PageHeader,
  SelectInput,
  Table,
  TextInput,
  Toggle,
} from "@/components/admin/ui";
import { useAdminUser, useCan } from "@/components/admin/session";

export const Route = createFileRoute("/admin/users")({ component: Users });

type U = Awaited<ReturnType<typeof adminUsers>>[number];

function Users() {
  const can = useCan();
  const me = useAdminUser();
  const qc = useQueryClient();
  const users = useQuery({ queryKey: ["admin", "users"], queryFn: () => adminUsers() });
  const roles = useQuery({ queryKey: ["admin", "roles"], queryFn: () => adminRoles() });
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<U | null>(null);
  const [resetLink, setResetLink] = useState<{ url: string; name: string } | null>(null);
  const roleOptions = (roles.data ?? [])
    .filter((r) => r.key !== "super_admin" || me.roleKey === "super_admin")
    .map((r) => ({ value: r.id, label: r.name }));
  const issue = useMutation({
    mutationFn: (u: U) =>
      adminIssueReset({ data: { id: u.id } }).then((r) => ({ ...r, name: u.name })),
    onSuccess: (r) =>
      setResetLink({ url: new URL(r.url, window.location.origin).href, name: r.name }),
    onError: (e) => toast.error(decodeError(e).message),
  });
  const mfa = useMutation({
    mutationFn: (u: U) => adminResetMfa({ data: { id: u.id } }),
    onSuccess: () => {
      toast.success("Two-step verification reset. They can sign in with their password.");
      void qc.invalidateQueries({ queryKey: ["admin", "users"] });
    },
    onError: (e) => toast.error(decodeError(e).message),
  });
  return (
    <>
      <PageHeader
        title="Users"
        description="Team accounts are created here — there is no public sign-up. Deactivating a user signs them out everywhere."
        actions={
          can("users.manage") && (
            <Button onClick={() => setCreating(true)}>
              <Plus className="h-3.5 w-3.5" /> Add user
            </Button>
          )
        }
      />
      {resetLink && (
        <Card title={`Password reset link for ${resetLink.name}`} className="mb-6">
          <p className="text-sm text-muted-foreground">
            Share this single-use link with the user through a trusted channel. It expires in 60
            minutes.
          </p>
          <div className="mt-3 flex gap-2">
            <input
              readOnly
              className="w-full rounded-sm border border-input bg-muted px-3 py-2 font-mono text-xs"
              value={resetLink.url}
              aria-label="Reset link"
              onFocus={(e) => e.currentTarget.select()}
            />
            <Button
              variant="secondary"
              onClick={() => {
                void navigator.clipboard.writeText(resetLink.url);
                toast.success("Copied");
              }}
            >
              <Copy className="h-3.5 w-3.5" /> Copy
            </Button>
            <Button variant="ghost" onClick={() => setResetLink(null)}>
              Done
            </Button>
          </div>
        </Card>
      )}
      {creating && (
        <NewUser
          roles={roleOptions}
          onDone={() => {
            setCreating(false);
            void qc.invalidateQueries({ queryKey: ["admin", "users"] });
          }}
        />
      )}
      {editing && (
        <EditUser
          user={editing}
          roles={roleOptions}
          isSelf={editing.id === me.id}
          onDone={() => {
            setEditing(null);
            void qc.invalidateQueries({ queryKey: ["admin", "users"] });
          }}
        />
      )}
      {users.isLoading && <Loading />}
      {users.error && <ErrorNote error={users.error} />}
      {users.data && (
        <Table head={["Name", "Email", "Role", "Status", "Two-step", "Last sign-in", ""]}>
          {users.data.map((u) => (
            <tr key={u.id}>
              <td className="px-4 py-3 font-medium">
                {u.name}
                {u.id === me.id && (
                  <span className="ml-2 text-xs text-muted-foreground">(you)</span>
                )}
              </td>
              <td className="px-4 py-3 text-xs">{u.email}</td>
              <td className="px-4 py-3 text-xs">{u.roleName}</td>
              <td className="px-4 py-3">
                <Badge tone={u.isActive ? "active" : "inactive"}>
                  {u.isActive ? "Active" : "Deactivated"}
                </Badge>
              </td>
              <td className="px-4 py-3 text-xs">{u.mfaEnabled ? "On" : "Off"}</td>
              <td className="px-4 py-3 text-xs text-muted-foreground">
                {fmtDate(u.lastLoginAt, true)}
              </td>
              <td className="space-x-2 whitespace-nowrap px-4 py-3 text-right">
                {can("users.manage") && (
                  <Button variant="secondary" onClick={() => setEditing(u)}>
                    Edit
                  </Button>
                )}
                {can("users.manage") && u.id !== me.id && u.mfaEnabled && (
                  <Button
                    variant="ghost"
                    loading={mfa.isPending && mfa.variables?.id === u.id}
                    onClick={() =>
                      window.confirm(
                        `Turn off two-step verification for ${u.name}? Do this only if you have confirmed it is really them asking.`,
                      ) && mfa.mutate(u)
                    }
                  >
                    Reset two-step
                  </Button>
                )}
                {can("users.manage") && u.id !== me.id && (
                  <Button
                    variant="ghost"
                    loading={issue.isPending && issue.variables?.id === u.id}
                    onClick={() => issue.mutate(u)}
                  >
                    Reset link
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}

function NewUser({
  roles,
  onDone,
}: {
  roles: { value: string; label: string }[];
  onDone: () => void;
}) {
  const [f, setF] = useState({ name: "", email: "", roleId: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const m = useMutation({
    mutationFn: () => adminCreateUser({ data: f }),
    onSuccess: () => {
      toast.success(
        "User created. Share the temporary password securely and ask them to change it.",
      );
      onDone();
    },
    onError: (e) => {
      const d = decodeError(e);
      setErrors(d.fieldErrors ?? {});
      toast.error(d.message);
    },
  });
  return (
    <Card title="New user" className="mb-6">
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput
          label="Full name"
          required
          value={f.name}
          onChange={(v) => setF({ ...f, name: v })}
          error={errors["name"]}
        />
        <TextInput
          label="Work email"
          required
          type="email"
          value={f.email}
          onChange={(v) => setF({ ...f, email: v })}
          error={errors["email"]}
        />
        <SelectInput
          label="Role"
          value={f.roleId}
          placeholder="Choose a role…"
          onChange={(v) => setF({ ...f, roleId: v })}
          options={roles}
          error={errors["roleId"]}
        />
        <TextInput
          label="Temporary password"
          type="password"
          value={f.password}
          onChange={(v) => setF({ ...f, password: v })}
          error={errors["password"]}
          help="At least 12 characters with a letter and a number. The user should change it after first sign-in."
        />
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button loading={m.isPending} onClick={() => m.mutate()}>
          Create user
        </Button>
      </div>
    </Card>
  );
}

function EditUser({
  user,
  roles,
  isSelf,
  onDone,
}: {
  user: U;
  roles: { value: string; label: string }[];
  isSelf: boolean;
  onDone: () => void;
}) {
  const [f, setF] = useState({
    id: user.id,
    name: user.name,
    roleId: user.roleId,
    isActive: user.isActive,
  });
  const m = useMutation({
    mutationFn: () => adminUpdateUser({ data: f }),
    onSuccess: () => {
      toast.success("User updated");
      onDone();
    },
    onError: (e) => toast.error(decodeError(e).message),
  });
  const opts = roles.some((r) => r.value === user.roleId)
    ? roles
    : [...roles, { value: user.roleId, label: user.roleName }];
  return (
    <Card title={`Edit ${user.email}`} className="mb-6">
      <div className="grid gap-4 md:grid-cols-3">
        <TextInput label="Name" value={f.name} onChange={(v) => setF({ ...f, name: v })} />
        <SelectInput
          label="Role"
          value={f.roleId}
          onChange={(v) => setF({ ...f, roleId: v })}
          options={opts}
          help={isSelf ? "You cannot change your own role." : undefined}
        />
        <div className="pt-6">
          <Toggle
            label="Active"
            checked={f.isActive}
            onChange={(v) => setF({ ...f, isActive: v })}
            help={isSelf ? "You cannot deactivate yourself." : "Inactive users cannot sign in."}
          />
        </div>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button loading={m.isPending} onClick={() => m.mutate()}>
          Save
        </Button>
      </div>
    </Card>
  );
}
