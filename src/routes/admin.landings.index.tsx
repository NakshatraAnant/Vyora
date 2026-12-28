import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { adminLandings } from "@/functions/admin-content";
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

export const Route = createFileRoute("/admin/landings/")({ component: Landings });

function Landings() {
  const can = useCan();
  const q = useQuery({ queryKey: ["admin", "landings"], queryFn: () => adminLandings() });
  return (
    <>
      <PageHeader
        title="City pages"
        description="Landing pages for a city or a kind of project. Write something only true of that place: search engines ignore copies of the same page with the city name swapped."
        actions={
          can("site.write") && (
            <ButtonLink to="/admin/landings/$id" params={{ id: "new" }}>
              <Plus className="h-3.5 w-3.5" /> New page
            </ButtonLink>
          )
        }
      />
      {q.isLoading && <Loading />}
      {q.error && <ErrorNote error={q.error} />}
      {q.data && (
        <Table head={["Title", "City", "Status", "Updated"]} empty={q.data.length === 0}>
          {q.data.map((p) => (
            <tr key={p.id} className="hover:bg-muted/40">
              <td className="px-4 py-3">
                <Link
                  to="/admin/landings/$id"
                  params={{ id: p.id }}
                  className="font-medium hover:text-bronze"
                >
                  {p.title}
                </Link>
                <div className="text-xs text-muted-foreground">/locations/{p.slug}</div>
              </td>
              <td className="px-4 py-3 text-xs">{p.city}</td>
              <td className="px-4 py-3">
                <Badge tone={p.publicationStatus}>{p.publicationStatus}</Badge>
              </td>
              <td className="px-4 py-3 text-xs text-muted-foreground">{fmtDate(p.updatedAt)}</td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
