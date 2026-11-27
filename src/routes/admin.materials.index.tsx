import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { adminMaterials } from "@/functions/admin-content";
import {
  Badge,
  ButtonLink,
  ErrorNote,
  fmtDate,
  Loading,
  PageHeader,
  Table,
} from "@/components/admin/ui";
import { useCan } from "@/components/admin/session";

export const Route = createFileRoute("/admin/materials/")({ component: MaterialsAdmin });

const AV = {
  in_library: "In library",
  on_request: "On request",
  discontinued: "Discontinued",
} as const;

function MaterialsAdmin() {
  const can = useCan();
  const q = useQuery({ queryKey: ["admin", "materials"], queryFn: () => adminMaterials() });
  return (
    <>
      <PageHeader
        title="Materials library"
        description="Curated materials shown on Materials & Craft. Specifications and suppliers prepare the ground for the future sourcing module."
        actions={
          can("materials.write") && (
            <ButtonLink to="/admin/materials/$id" params={{ id: "new" }}>
              <Plus className="h-3.5 w-3.5" /> New material
            </ButtonLink>
          )
        }
      />
      {q.isLoading && <Loading />}
      {q.error && <ErrorNote error={q.error} />}
      {q.data && (
        <Table
          head={["Order", "Material", "Availability", "Status", "Updated"]}
          empty={q.data.length === 0}
        >
          {q.data.map((m) => (
            <tr key={m.id} className="hover:bg-muted/40">
              <td className="px-4 py-3 text-xs text-muted-foreground">{m.sortOrder}</td>
              <td className="px-4 py-3">
                <Link
                  to="/admin/materials/$id"
                  params={{ id: m.id }}
                  className="font-medium hover:text-bronze"
                >
                  {m.name}
                </Link>
              </td>
              <td className="px-4 py-3 text-xs">{AV[m.availability]}</td>
              <td className="px-4 py-3">
                <Badge tone={m.publicationStatus}>{m.publicationStatus}</Badge>
              </td>
              <td className="px-4 py-3 text-xs text-muted-foreground">{fmtDate(m.updatedAt)}</td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
