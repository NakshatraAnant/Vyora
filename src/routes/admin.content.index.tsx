import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { adminListBlocks } from "@/functions/admin-content";
import { ErrorNote, fmtDate, Loading, PageHeader } from "@/components/admin/ui";

export const Route = createFileRoute("/admin/content/")({ component: ContentIndex });

function ContentIndex() {
  const q = useQuery({ queryKey: ["admin", "blocks"], queryFn: () => adminListBlocks() });
  const groups = ["Site", "Pages", "Shared sections"] as const;
  return (
    <>
      <PageHeader
        title="Pages & settings"
        description="Site-wide settings, page copy and shared sections. Projects, services, materials and articles are edited in their own sections."
      />
      {q.isLoading && <Loading />}
      {q.error && <ErrorNote error={q.error} />}
      {q.data && (
        <div className="grid gap-8 lg:grid-cols-3">
          {groups.map((g) => (
            <section key={g}>
              <h2 className="mb-3 font-sans text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
                {g}
              </h2>
              <ul className="divide-y divide-border rounded-sm border border-border bg-card">
                {q.data
                  .filter((b) => b.group === g)
                  .map((b) => (
                    <li key={b.key}>
                      <Link
                        to="/admin/content/$key"
                        params={{ key: b.key }}
                        className="block px-4 py-3 hover:bg-muted/40"
                      >
                        <span className="font-medium">{b.label}</span>
                        <span className="block text-xs text-muted-foreground">
                          {b.updatedAt ? `Edited ${fmtDate(b.updatedAt, true)}` : "Original copy"}
                        </span>
                      </Link>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
