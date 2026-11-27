import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { adminSaveSupplier, adminSuppliers } from "@/functions/admin-content";
import { useSave } from "@/components/admin/forms";
import {
  Badge,
  Button,
  Card,
  ErrorNote,
  Loading,
  PageHeader,
  Table,
  TextInput,
  Toggle,
} from "@/components/admin/ui";
import { useCan } from "@/components/admin/session";

export const Route = createFileRoute("/admin/suppliers")({ component: Suppliers });

type S = {
  id?: string;
  name: string;
  contactName: string;
  email: string;
  phone: string;
  city: string;
  website: string;
  notes: string;
  isActive: boolean;
};
const EMPTY: S = {
  name: "",
  contactName: "",
  email: "",
  phone: "",
  city: "",
  website: "",
  notes: "",
  isActive: true,
};

function Suppliers() {
  const can = useCan();
  const q = useQuery({ queryKey: ["admin", "suppliers"], queryFn: () => adminSuppliers() });
  const [editing, setEditing] = useState<S | null>(null);
  const save = useSave({
    save: (d: S) => adminSaveSupplier({ data: d }),
    invalidate: [["admin", "suppliers"]],
    isNew: false,
    label: "Supplier",
  });
  const set =
    <K extends keyof S>(k: K) =>
    (v: S[K]) =>
      setEditing((x) => (x ? { ...x, [k]: v } : x));
  return (
    <>
      <PageHeader
        title="Suppliers"
        description="Internal supplier master linked from the materials library. This is the foundation for vendor management and procurement (scorecards, RFQs and POs are a later module)."
        actions={
          can("materials.write") && (
            <Button onClick={() => setEditing(EMPTY)}>
              <Plus className="h-3.5 w-3.5" /> Add supplier
            </Button>
          )
        }
      />
      {editing && (
        <Card title={editing.id ? "Edit supplier" : "New supplier"} className="mb-6">
          <div className="grid gap-4 md:grid-cols-3">
            <TextInput
              label="Company"
              required
              value={editing.name}
              onChange={set("name")}
              error={save.errors["name"]}
            />
            <TextInput
              label="Contact person"
              value={editing.contactName}
              onChange={set("contactName")}
            />
            <TextInput label="City" value={editing.city} onChange={set("city")} />
            <TextInput
              label="Email"
              type="email"
              value={editing.email}
              onChange={set("email")}
              error={save.errors["email"]}
            />
            <TextInput label="Phone" value={editing.phone} onChange={set("phone")} />
            <TextInput
              label="Website"
              value={editing.website}
              onChange={set("website")}
              error={save.errors["website"]}
              placeholder="https://"
            />
            <div className="md:col-span-3">
              <TextInput
                label="Notes"
                multiline
                rows={3}
                value={editing.notes}
                onChange={set("notes")}
              />
            </div>
            <Toggle label="Active" checked={editing.isActive} onChange={set("isActive")} />
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              loading={save.isPending}
              onClick={() => save.mutate(editing, { onSuccess: () => setEditing(null) })}
            >
              Save supplier
            </Button>
          </div>
        </Card>
      )}
      {q.isLoading && <Loading />}
      {q.error && <ErrorNote error={q.error} />}
      {q.data && (
        <Table head={["Supplier", "Contact", "City", "Status", ""]} empty={q.data.length === 0}>
          {q.data.map((s) => (
            <tr key={s.id}>
              <td className="px-4 py-3 font-medium">
                {s.name}
                {s.website && (
                  <div className="text-xs font-normal text-muted-foreground">{s.website}</div>
                )}
              </td>
              <td className="px-4 py-3 text-xs">
                {s.contactName}
                <div className="text-muted-foreground">
                  {s.email} {s.phone}
                </div>
              </td>
              <td className="px-4 py-3 text-xs">{s.city}</td>
              <td className="px-4 py-3">
                <Badge tone={s.isActive ? "active" : "inactive"}>
                  {s.isActive ? "Active" : "Inactive"}
                </Badge>
              </td>
              <td className="px-4 py-3 text-right">
                {can("materials.write") && (
                  <Button variant="secondary" onClick={() => setEditing({ ...s })}>
                    Edit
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
