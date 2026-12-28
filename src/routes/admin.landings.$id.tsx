import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  adminDeleteLanding,
  adminLanding,
  adminSaveLanding,
  adminVerticals,
} from "@/functions/admin-content";
import { landingInput, type LandingForm } from "@/lib/schemas";
import { HistoryCard } from "@/components/admin/HistoryCard";
import { MediaIdField } from "@/components/admin/MediaPicker";
import { Repeater } from "@/components/admin/Repeater";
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
  Loading,
  PageHeader,
  SelectInput,
  TextInput,
} from "@/components/admin/ui";
import { useCan } from "@/components/admin/session";

export const Route = createFileRoute("/admin/landings/$id")({ component: LandingEditor });

const EMPTY: LandingForm = {
  slug: "",
  title: "",
  titleAccent: "",
  city: "",
  verticalId: null,
  intro: "",
  imageId: null,
  sections: [],
  faqs: [],
  publicationStatus: "draft",
  sortOrder: 100,
  seoTitle: "",
  seoDescription: "",
};

function LandingEditor() {
  const { id } = Route.useParams();
  const isNew = id === "new";
  const navigate = useNavigate();
  const can = useCan();
  const q = useQuery({
    queryKey: ["admin", "landing", id],
    queryFn: () => adminLanding({ data: { id } }),
    enabled: !isNew,
  });
  const verts = useQuery({ queryKey: ["admin", "verticals"], queryFn: () => adminVerticals() });
  const [f, setF] = useState<LandingForm>(EMPTY);
  const [original, setOriginal] = useState<Pub | null>(null);
  useEffect(() => {
    if (!q.data) return;
    setF(q.data);
    setOriginal(q.data.publicationStatus);
  }, [q.data]);
  const set =
    <K extends keyof LandingForm>(k: K) =>
    (v: LandingForm[K]) =>
      setF((x) => ({ ...x, [k]: v }));
  const save = useSave({
    save: (d: LandingForm) => adminSaveLanding({ data: d }),
    invalidate: [
      ["admin", "landings"],
      ["admin", "landing", id],
      ["admin", "revisions", "landing_page", id],
    ],
    isNew,
    label: "Page",
    onCreatedNavigate: (nid) =>
      void navigate({ to: "/admin/landings/$id", params: { id: nid }, replace: true }),
  });
  const del = useDelete({
    remove: (pid) => adminDeleteLanding({ data: { id: pid } }),
    invalidate: [["admin", "landings"]],
    after: () => void navigate({ to: "/admin/landings" }),
    label: "Page",
  });
  if (!isNew && q.isLoading) return <Loading />;
  if (!isNew && q.error) return <ErrorNote error={q.error} />;
  const e = save.errors;
  const readOnly = !can("site.write");
  return (
    <>
      <PageHeader
        back={{ to: "/admin/landings", label: "City pages" }}
        title={isNew ? "New page" : f.title || "Page"}
        actions={
          <>
            {!isNew && (
              <a
                href={`/admin/preview/landing/${id}`}
                target="_blank"
                rel="noopener"
                className="text-xs underline"
              >
                Preview saved version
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
          <Card title="Page">
            <div className="grid gap-4 md:grid-cols-2">
              <TextInput
                label="Title"
                required
                value={f.title}
                onChange={set("title")}
                error={e["title"]}
              />
              <TextInput
                label="Title, second line (italic)"
                value={f.titleAccent}
                onChange={set("titleAccent")}
              />
              <SlugInput
                value={f.slug}
                onChange={set("slug")}
                title={f.title}
                error={e["slug"]}
                base="/locations"
              />
              <TextInput label="City" value={f.city} onChange={set("city")} error={e["city"]} />
              <SelectInput
                label="Vertical to link to"
                value={f.verticalId ?? ""}
                placeholder="None"
                onChange={(v) => set("verticalId")(v || null)}
                options={(verts.data ?? []).map((v) => ({ value: v.id, label: v.name }))}
              />
              <MediaIdField label="Cover image" value={f.imageId} onChange={set("imageId")} />
              <div className="md:col-span-2">
                <TextInput
                  label="Introduction"
                  multiline
                  rows={3}
                  value={f.intro}
                  onChange={set("intro")}
                  error={e["intro"]}
                />
              </div>
            </div>
          </Card>
          <Card title="Content">
            <div className="space-y-6">
              <Repeater
                label="Sections"
                items={f.sections}
                onChange={set("sections")}
                empty={{ title: "", body: "" }}
                max={12}
                addLabel="Add a section"
              >
                {(x, s, i) => (
                  <>
                    <TextInput
                      label="Heading"
                      value={x.title}
                      onChange={(title) => s({ title })}
                      error={e[`sections.${i}.title`]}
                    />
                    <TextInput
                      label="Text"
                      multiline
                      value={x.body}
                      onChange={(body) => s({ body })}
                    />
                  </>
                )}
              </Repeater>
              <Repeater
                label="Questions"
                items={f.faqs}
                onChange={set("faqs")}
                empty={{ question: "", answer: "" }}
                max={12}
                addLabel="Add a question"
              >
                {(x, s, i) => (
                  <>
                    <TextInput
                      label="Question"
                      value={x.question}
                      onChange={(question) => s({ question })}
                      error={e[`faqs.${i}.question`]}
                    />
                    <TextInput
                      label="Answer"
                      multiline
                      rows={3}
                      value={x.answer}
                      onChange={(answer) => s({ answer })}
                    />
                  </>
                )}
              </Repeater>
            </div>
          </Card>
        </div>
        <div className="space-y-6">
          <PublicationCard
            status={f.publicationStatus}
            onStatus={set("publicationStatus")}
            sortOrder={f.sortOrder}
            onSort={set("sortOrder")}
            original={original}
          />
          <SeoCard
            title={f.seoTitle}
            description={f.seoDescription}
            onTitle={set("seoTitle")}
            onDescription={set("seoDescription")}
            fallbackTitle={f.title}
          />
          {!isNew && (
            <HistoryCard
              type="landing_page"
              id={id}
              disabled={readOnly}
              onRestore={(s) => {
                const p = landingInput.safeParse(s);
                if (p.success) setF({ ...p.data, id });
              }}
            />
          )}
          {!isNew && !readOnly && (
            <Button
              variant="danger"
              className="w-full"
              loading={del.isPending}
              onClick={() =>
                window.confirm("Delete this page? It will be removed from the website.") &&
                del.mutate(id)
              }
            >
              Delete page
            </Button>
          )}
        </div>
      </fieldset>
    </>
  );
}
