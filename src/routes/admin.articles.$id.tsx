import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import {
  adminArticle,
  adminArticleOptionsFn,
  adminAuthors,
  adminDeleteArticle,
  adminSaveArticle,
  adminTerms,
} from "@/functions/admin-content";
import { articleInput, type ArticleForm } from "@/lib/schemas";
import { HistoryCard } from "@/components/admin/HistoryCard";
import { Markdown } from "@/components/site/Markdown";
import { MediaIdField } from "@/components/admin/MediaPicker";
import {
  PublicationCard,
  SeoCard,
  SlugInput,
  useDelete,
  useSave,
  type Pub,
} from "@/components/admin/forms";
import {
  Button,
  Card,
  ErrorNote,
  Field,
  fromLocalInput,
  inputCls,
  Loading,
  PageHeader,
  SelectInput,
  TextInput,
  Toggle,
  toLocalInput,
} from "@/components/admin/ui";
import { useCan } from "@/components/admin/session";

export const Route = createFileRoute("/admin/articles/$id")({ component: ArticleEditor });

type Form = ArticleForm;
const EMPTY: Form = {
  slug: "",
  title: "",
  categoryId: null,
  authorId: null,
  coverId: null,
  excerpt: "",
  body: "",
  readingMinutes: 4,
  isFeatured: false,
  isSample: false,
  relatedIds: [],
  publicationStatus: "draft",
  publishedAt: null,
  sortOrder: 100,
  seoTitle: "",
  seoDescription: "",
};

function ArticleEditor() {
  const { id } = Route.useParams();
  const isNew = id === "new";
  const navigate = useNavigate();
  const can = useCan();
  const q = useQuery({
    queryKey: ["admin", "article", id],
    queryFn: () => adminArticle({ data: { id } }),
    enabled: !isNew,
  });
  const cats = useQuery({
    queryKey: ["admin", "terms", "article_category"],
    queryFn: () => adminTerms({ data: { taxonomy: "article_category" } }),
  });
  const authors = useQuery({ queryKey: ["admin", "authors"], queryFn: () => adminAuthors() });
  const others = useQuery({
    queryKey: ["admin", "article-options"],
    queryFn: () => adminArticleOptionsFn(),
  });
  const [f, setF] = useState<Form>(EMPTY);
  const [original, setOriginal] = useState<Pub | null>(null);
  const [preview, setPreview] = useState(false);
  useEffect(() => {
    if (!q.data) return;
    const a = q.data;
    setF({
      id: a.id,
      slug: a.slug,
      title: a.title,
      categoryId: a.categoryId,
      authorId: a.authorId,
      coverId: a.coverId,
      excerpt: a.excerpt,
      body: a.body,
      readingMinutes: a.readingMinutes,
      isFeatured: a.isFeatured,
      isSample: a.isSample,
      relatedIds: a.relatedIds,
      publicationStatus: a.publicationStatus,
      publishedAt: a.publishedAt,
      sortOrder: a.sortOrder,
      seoTitle: a.seoTitle,
      seoDescription: a.seoDescription,
    });
    setOriginal(a.publicationStatus);
  }, [q.data]);
  const set =
    <K extends keyof Form>(k: K) =>
    (v: Form[K]) =>
      setF((x) => ({ ...x, [k]: v }));
  const save = useSave({
    save: (d: Form) => adminSaveArticle({ data: d }),
    invalidate: [
      ["admin", "articles"],
      ["admin", "article", id],
      ["admin", "dashboard"],
    ],
    isNew,
    label: "Article",
    onCreatedNavigate: (nid) =>
      void navigate({ to: "/admin/articles/$id", params: { id: nid }, replace: true }),
  });
  const del = useDelete({
    remove: (aid) => adminDeleteArticle({ data: { id: aid } }),
    invalidate: [["admin", "articles"]],
    after: () => void navigate({ to: "/admin/articles" }),
    label: "Article",
  });
  if (!isNew && q.isLoading) return <Loading />;
  if (!isNew && q.error) return <ErrorNote error={q.error} />;
  const readOnly = !can("insights.write");
  const words = f.body.trim() ? f.body.trim().split(/\s+/).length : 0;
  const scheduled =
    f.publicationStatus === "published" && f.publishedAt && new Date(f.publishedAt) > new Date();
  return (
    <>
      <PageHeader
        back={{ to: "/admin/articles", label: "Insights" }}
        title={isNew ? "New article" : f.title}
        actions={
          <>
            {original === "published" && !scheduled && (
              <a
                href={`/insights/${f.slug}`}
                target="_blank"
                rel="noopener"
                className="inline-flex items-center gap-1 text-xs underline"
              >
                View on site <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {!readOnly && (
              <Button loading={save.isPending} onClick={() => save.mutate(f)}>
                Save
              </Button>
            )}
          </>
        }
      />
      <fieldset disabled={readOnly} className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="Article">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <TextInput
                  label="Title"
                  required
                  value={f.title}
                  onChange={set("title")}
                  error={save.errors["title"]}
                />
              </div>
              <SlugInput
                value={f.slug}
                onChange={set("slug")}
                title={f.title}
                error={save.errors["slug"]}
                base="/insights"
              />
              <SelectInput
                label="Category"
                value={f.categoryId ?? ""}
                placeholder="—"
                onChange={(v) => set("categoryId")(v || null)}
                options={(cats.data ?? []).map((c) => ({ value: c.id, label: c.label }))}
              />
              <SelectInput
                label="Author"
                value={f.authorId ?? ""}
                placeholder="VYORA (no author)"
                onChange={(v) => set("authorId")(v || null)}
                options={(authors.data ?? []).map((a) => ({ value: a.id, label: a.name }))}
              />
              <TextInput
                label="Reading time (minutes)"
                type="number"
                value={String(f.readingMinutes)}
                onChange={(v) => set("readingMinutes")(Math.max(1, Number(v) || 1))}
                help={`${words} words ≈ ${Math.max(1, Math.round(words / 220))} min`}
              />
              <div className="md:col-span-2">
                <TextInput
                  label="Excerpt"
                  multiline
                  rows={2}
                  value={f.excerpt}
                  onChange={set("excerpt")}
                  help="Shown on cards and as the article's standfirst."
                />
              </div>
              <MediaIdField label="Cover image" value={f.coverId} onChange={set("coverId")} />
            </div>
          </Card>
          <Card
            title="Body"
            actions={
              <button
                type="button"
                className="text-xs underline"
                onClick={() => setPreview((p) => !p)}
              >
                {preview ? "Edit" : "Preview"}
              </button>
            }
          >
            {preview ? (
              <Markdown source={f.body} className="space-y-5 text-base leading-relaxed" />
            ) : (
              <Field
                label="Content"
                help={
                  <>
                    Separate paragraphs with a blank line. Supports <code>## Heading</code>,{" "}
                    <code>### Subheading</code>, <code>&gt; quote</code>, <code>- list</code>,{" "}
                    <code>**bold**</code>, <code>*italic*</code> and <code>[link](https://…)</code>.
                    HTML is not rendered.
                  </>
                }
                error={save.errors["body"]}
              >
                {(fid) => (
                  <textarea
                    id={fid}
                    rows={18}
                    className={`${inputCls} font-mono text-[0.82rem] leading-relaxed`}
                    value={f.body}
                    onChange={(e) => set("body")(e.target.value)}
                  />
                )}
              </Field>
            )}
          </Card>
        </div>
        <div className="space-y-6">
          <PublicationCard
            status={f.publicationStatus}
            onStatus={set("publicationStatus")}
            sortOrder={f.sortOrder}
            onSort={set("sortOrder")}
            original={original}
            extra={
              <>
                <Field
                  label="Publish date & time"
                  help={
                    scheduled
                      ? "Scheduled: it will appear automatically at this time."
                      : "Leave empty to publish immediately when status is Published."
                  }
                >
                  {(fid) => (
                    <input
                      id={fid}
                      type="datetime-local"
                      className={inputCls}
                      value={toLocalInput(f.publishedAt)}
                      onChange={(e) => set("publishedAt")(fromLocalInput(e.target.value))}
                    />
                  )}
                </Field>
                <Toggle
                  label="Featured"
                  help="Featured articles lead the Insights page."
                  checked={f.isFeatured}
                  onChange={set("isFeatured")}
                />
                <Toggle
                  label="Sample / demonstration content"
                  help="Labels the article as sample editorial on the site."
                  checked={f.isSample}
                  onChange={set("isSample")}
                />
              </>
            }
          />
          <Card title="Related reading">
            <div className="max-h-56 space-y-1 overflow-y-auto text-sm">
              {(others.data ?? [])
                .filter((o) => o.id !== id)
                .map((o) => (
                  <label key={o.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={f.relatedIds.includes(o.id)}
                      onChange={(e) =>
                        set("relatedIds")(
                          e.target.checked
                            ? [...f.relatedIds, o.id].slice(0, 6)
                            : f.relatedIds.filter((x) => x !== o.id),
                        )
                      }
                    />{" "}
                    {o.title}
                  </label>
                ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Up to three are shown; the latest articles fill any gaps.
            </p>
          </Card>
          <SeoCard
            title={f.seoTitle}
            description={f.seoDescription}
            onTitle={set("seoTitle")}
            onDescription={set("seoDescription")}
            fallbackTitle={f.title}
          />
          {!isNew && (
            <HistoryCard
              type="article"
              id={id}
              disabled={readOnly}
              onRestore={(s) => {
                const p = articleInput.safeParse(s);
                if (p.success) setF({ ...p.data, id });
              }}
            />
          )}
          {!isNew && !readOnly && (
            <Button
              variant="danger"
              className="w-full"
              loading={del.isPending}
              onClick={() => window.confirm("Delete this article?") && del.mutate(id)}
            >
              Delete article
            </Button>
          )}
        </div>
      </fieldset>
    </>
  );
}
