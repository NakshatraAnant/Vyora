import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { adminProjects } from "@/functions/admin-content";
import {
  Badge,
  ButtonLink,
  ErrorNote,
  fmtDate,
  inputCls,
  Loading,
  PageHeader,
  Pagination,
  Table,
} from "@/components/admin/ui";
import { useCan } from "@/components/admin/session";

export const Route = createFileRoute("/admin/projects/")({ component: Projects });

const NATURE = { concept: "Concept", in_progress: "In progress", completed: "Completed" } as const;

function Projects() {
  const can = useCan();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"" | "draft" | "published" | "archived">("");
  const list = useQuery({
    queryKey: ["admin", "projects", { page, q, status }],
    queryFn: () =>
      adminProjects({
        data: { page, pageSize: 25, ...(q ? { q } : {}), ...(status ? { status } : {}) },
      }),
    placeholderData: keepPreviousData,
  });
  return (
    <>
      <PageHeader
        title="Portfolio"
        description="Projects shown on the public Projects page. Mark illustrative work as Concept — never present concepts as completed client projects."
        actions={
          can("portfolio.write") && (
            <ButtonLink to="/admin/projects/$id" params={{ id: "new" }}>
              <Plus className="h-3.5 w-3.5" /> New project
            </ButtonLink>
          )
        }
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <input
          className={`${inputCls} max-w-xs`}
          placeholder="Search title or location"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          aria-label="Search projects"
        />
        <select
          className={`${inputCls} max-w-[12rem]`}
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as typeof status);
            setPage(1);
          }}
          aria-label="Status"
        >
          <option value="">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
      </div>
      {list.isLoading && <Loading />}
      {list.error && <ErrorNote error={list.error} />}
      {list.data && (
        <>
          <Table
            head={["Title", "Category", "Type", "Status", "Featured", "Updated"]}
            empty={list.data.items.length === 0}
          >
            {list.data.items.map((p) => (
              <tr key={p.id} className="hover:bg-muted/40">
                <td className="px-4 py-3">
                  <Link
                    to="/admin/projects/$id"
                    params={{ id: p.id }}
                    className="font-medium hover:text-bronze"
                  >
                    {p.title}
                  </Link>
                  <div className="text-xs text-muted-foreground">/projects/{p.slug}</div>
                </td>
                <td className="px-4 py-3 text-xs">{p.category}</td>
                <td className="px-4 py-3">
                  <Badge tone={p.projectNature}>{NATURE[p.projectNature]}</Badge>
                </td>
                <td className="px-4 py-3">
                  <Badge tone={p.publicationStatus}>{p.publicationStatus}</Badge>
                </td>
                <td className="px-4 py-3 text-xs">{p.isFeatured ? "Yes" : "—"}</td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{fmtDate(p.updatedAt)}</td>
              </tr>
            ))}
          </Table>
          <Pagination page={page} pageSize={25} total={list.data.total} onPage={setPage} />
        </>
      )}
    </>
  );
}
