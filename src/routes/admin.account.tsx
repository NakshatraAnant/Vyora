import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { changePassword } from "@/functions/auth";
import { decodeError } from "@/lib/client-errors";
import { PERMISSIONS } from "@/lib/permissions";
import { Button, Card, PageHeader, TextInput } from "@/components/admin/ui";
import { MfaCard } from "@/components/admin/MfaCard";
import { useAdminUser } from "@/components/admin/session";

export const Route = createFileRoute("/admin/account")({ component: Account });

function Account() {
  const user = useAdminUser();
  const [f, setF] = useState({ current: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const m = useMutation({
    mutationFn: () => {
      if (f.password !== f.confirm) return Promise.reject(new Error("mismatch"));
      return changePassword({ data: { current: f.current, password: f.password } });
    },
    onSuccess: () => {
      setF({ current: "", password: "", confirm: "" });
      setErrors({});
      toast.success("Password changed. Other sessions have been signed out.");
    },
    onError: (e) => {
      if (e instanceof Error && e.message === "mismatch")
        return setErrors({ confirm: "Passwords do not match." });
      const d = decodeError(e);
      setErrors(d.fieldErrors ?? {});
      toast.error(d.message);
    },
  });
  return (
    <>
      <PageHeader title="My account" description={`${user.email} · ${user.roleName}`} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Change password">
          <div className="space-y-4">
            <TextInput
              label="Current password"
              type="password"
              value={f.current}
              onChange={(v) => setF({ ...f, current: v })}
              error={errors["current"]}
            />
            <TextInput
              label="New password"
              type="password"
              value={f.password}
              onChange={(v) => setF({ ...f, password: v })}
              error={errors["password"]}
              help="At least 12 characters, including a letter and a number."
            />
            <TextInput
              label="Confirm new password"
              type="password"
              value={f.confirm}
              onChange={(v) => setF({ ...f, confirm: v })}
              error={errors["confirm"]}
            />
            <Button
              loading={m.isPending}
              disabled={!f.current || !f.password}
              onClick={() => m.mutate()}
            >
              Update password
            </Button>
          </div>
        </Card>
        <MfaCard />
        <Card title="What you can do">
          <ul className="space-y-1 text-sm">
            {user.permissions.map((p) => (
              <li key={p}>{PERMISSIONS[p]}</li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
