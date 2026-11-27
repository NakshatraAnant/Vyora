import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { adminArticles, adminAuthors, adminSaveAuthor } from "@/functions/admin-content";
import { useSave } from "@/components/admin/forms";
import { MediaIdField } from "@/components/admin/MediaPicker";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  ErrorNote,
  fmtDate,
  inputCls,
  Loading,
  PageHeader,
  Pagination,
  Table,
  TextInput,
} from "@/components/admin/ui";
import { useCan } from "@/components/admin/session";

export const Route = createFileRoute("/admin/articles/")({ component: Articles });

function Articles() {
  const can = useCan();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"" | "draft" | "published" | "archived">("");
  const list = useQuery({
    queryKey: ["admin", "articles", { page, q, status }],
    queryFn: () =>
      adminArticles({
        data: { page, pageSize: 25, ...(q ? { q } : {}), ...(status ? { status } : {}) },
      }),
    placeholderData: keepPreviousData,
  });
  return (
    <>
      <PageHeader
        title="Insights"
        description="Articles for the journal. Set a future publish date to schedule an article."
        actions={
          can("insights.write") && (
            <ButtonLink to="/admin/articles/$id" params={{ id: "new" }}>
              <Plus className="h-3.5 w-3.5" /> New article
            </ButtonLink>
          )
        }
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <input
          className={`${inputCls} max-w-xs`}
          placeholder="Search title or excerpt"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          aria-label="Search articles"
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
          <option value="published">Published / scheduled</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
      </div>
      {list.isLoading && <Loading />}
      {list.error && <ErrorNote error={list.error} />}
      {list.data && (
        <>
          <Table
            head={["Title", "Category", "Status", "Publish date", "Updated"]}
            empty={list.data.items.length === 0}
          >
            {list.data.items.map((a) => (
              <tr key={a.id} className="hover:bg-muted/40">
                <td className="px-4 py-3">
                  <Link
                    to="/admin/articles/$id"
                    params={{ id: a.id }}
                    className="font-medium hover:text-bronze"
                  >
                    {a.title}
                  </Link>
                  {a.isFeatured && <span className="ml-2 text-xs text-bronze">Featured</span>}
                </td>
                <td className="px-4 py-3 text-xs">{a.category}</td>
                <td className="px-4 py-3">
                  <Badge tone={a.status}>{a.status}</Badge>
                </td>
                <td className="px-4 py-3 text-xs">{fmtDate(a.publishedAt, true)}</td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{fmtDate(a.updatedAt)}</td>
              </tr>
            ))}
          </Table>
          <Pagination page={page} pageSize={25} total={list.data.total} onPage={setPage} />
        </>
      )}
      <Authors />
    </>
  );
}

type A = { id?: string; name: string; roleTitle: string; bio: string; avatarId: string | null };
function Authors() {
  const can = useCan();
  const q = useQuery({ queryKey: ["admin", "authors"], queryFn: () => adminAuthors() });
  const [editing, setEditing] = useState<A | null>(null);
  const save = useSave({
    save: (d: A) => adminSaveAuthor({ data: d }),
    invalidate: [["admin", "authors"]],
    isNew: false,
    label: "Author",
  });
  return (
    <section className="mt-12">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-sans text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
          Authors
        </h2>
        {can("insights.write") && (
          <Button
            variant="secondary"
            onClick={() => setEditing({ name: "", roleTitle: "", bio: "", avatarId: null })}
          >
            <Plus className="h-3.5 w-3.5" /> Add author
          </Button>
        )}
      </div>
      {editing && (
        <Card className="mb-4">
          <div className="grid gap-4 md:grid-cols-2">
            <TextInput
              label="Name"
              value={editing.name}
              onChange={(v) => setEditing({ ...editing, name: v })}
              error={save.errors["name"]}
            />
            <TextInput
              label="Role / title"
              value={editing.roleTitle}
              onChange={(v) => setEditing({ ...editing, roleTitle: v })}
            />
            <TextInput
              label="Bio"
              multiline
              rows={3}
              value={editing.bio}
              onChange={(v) => setEditing({ ...editing, bio: v })}
            />
            <MediaIdField
              label="Portrait"
              value={editing.avatarId}
              onChange={(v) => setEditing({ ...editing, avatarId: v })}
            />
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              loading={save.isPending}
              onClick={() => save.mutate(editing, { onSuccess: () => setEditing(null) })}
            >
              Save author
            </Button>
          </div>
        </Card>
      )}
      {q.data && q.data.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No authors yet. Articles without an author are credited to VYORA.
        </p>
      )}
      <ul className="divide-y divide-border rounded-sm border border-border bg-card">
        {q.data?.map((a) => (
          <li key={a.id} className="flex items-center justify-between px-4 py-3 text-sm">
            <span>
              <span className="font-medium">{a.name}</span>{" "}
              <span className="text-muted-foreground">{a.roleTitle}</span>
            </span>
            {can("insights.write") && (
              <Button variant="secondary" onClick={() => setEditing({ ...a })}>
                Edit
              </Button>
            )}
          </li>
        ))}
      </ul>
      {q.error && <ErrorNote error={q.error} />}
    </section>
  );
}
