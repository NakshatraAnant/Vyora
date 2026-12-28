import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import {
  adminDeleteProject,
  adminProject,
  adminSaveProject,
  adminTerms,
} from "@/functions/admin-content";
import { adminVerticals } from "@/functions/admin-content";
import { EMPTY_CASE_STUDY } from "@/lib/case-study";
import { projectInput, type ProjectForm } from "@/lib/schemas";
import { CaseStudyEditor } from "@/components/admin/CaseStudyEditor";
import { HistoryCard } from "@/components/admin/HistoryCard";
import { GalleryField, MediaIdField } from "@/components/admin/MediaPicker";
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
  ListInput,
  Loading,
  PageHeader,
  SelectInput,
  TextInput,
  Toggle,
} from "@/components/admin/ui";
import { useCan } from "@/components/admin/session";

export const Route = createFileRoute("/admin/projects/$id")({ component: ProjectEditor });

type Form = ProjectForm;
const EMPTY: Form = {
  slug: "",
  title: "",
  categoryId: null,
  verticalId: null,
  summary: "",
  narrative: [],
  location: "",
  propertyType: "",
  areaSqft: null,
  designStyle: "",
  palette: [],
  projectNature: "concept",
  coverId: null,
  galleryIds: [],
  template: "residential",
  caseStudy: EMPTY_CASE_STUDY,
  isFeatured: false,
  publicationStatus: "draft",
  sortOrder: 100,
  seoTitle: "",
  seoDescription: "",
};

function ProjectEditor() {
  const { id } = Route.useParams();
  const isNew = id === "new";
  const navigate = useNavigate();
  const can = useCan();
  const q = useQuery({
    queryKey: ["admin", "project", id],
    queryFn: () => adminProject({ data: { id } }),
    enabled: !isNew,
  });
  const cats = useQuery({
    queryKey: ["admin", "terms", "project_category"],
    queryFn: () => adminTerms({ data: { taxonomy: "project_category" } }),
  });
  const verts = useQuery({ queryKey: ["admin", "verticals"], queryFn: () => adminVerticals() });
  const [f, setF] = useState<Form>(EMPTY);
  const [original, setOriginal] = useState<Pub | null>(null);
  useEffect(() => {
    if (!q.data) return;
    const p = q.data;
    setF({
      id: p.id,
      slug: p.slug,
      title: p.title,
      categoryId: p.categoryId,
      verticalId: p.verticalId,
      summary: p.summary,
      narrative: p.narrative,
      location: p.location,
      propertyType: p.propertyType,
      areaSqft: p.areaSqft,
      designStyle: p.designStyle,
      palette: p.palette,
      projectNature: p.projectNature,
      coverId: p.coverId,
      galleryIds: p.galleryIds,
      template: p.template,
      caseStudy: { ...EMPTY_CASE_STUDY, ...p.caseStudy },
      isFeatured: p.isFeatured,
      publicationStatus: p.publicationStatus,
      sortOrder: p.sortOrder,
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
    });
    setOriginal(p.publicationStatus);
  }, [q.data]);
  const set =
    <K extends keyof Form>(k: K) =>
    (v: Form[K]) =>
      setF((x) => ({ ...x, [k]: v }));
  const save = useSave({
    save: (d: Form) => adminSaveProject({ data: d }),
    invalidate: [
      ["admin", "projects"],
      ["admin", "project", id],
      ["admin", "dashboard"],
      ["admin", "revisions", "project", id],
    ],
    isNew,
    label: "Project",
    onCreatedNavigate: (nid) =>
      void navigate({ to: "/admin/projects/$id", params: { id: nid }, replace: true }),
  });
  const del = useDelete({
    remove: (pid) => adminDeleteProject({ data: { id: pid } }),
    invalidate: [["admin", "projects"]],
    after: () => void navigate({ to: "/admin/projects" }),
    label: "Project",
  });

  if (!isNew && q.isLoading) return <Loading />;
  if (!isNew && q.error) return <ErrorNote error={q.error} />;
  const e = save.errors;
  const readOnly = !can("portfolio.write");

  return (
    <>
      <PageHeader
        back={{ to: "/admin/projects", label: "Portfolio" }}
        title={isNew ? "New project" : f.title || "Project"}
        actions={
          <>
            {!isNew && (
              <a
                href={`/admin/preview/project/${id}`}
                target="_blank"
                rel="noopener"
                className="text-xs underline"
              >
                Preview saved version
              </a>
            )}
            {original === "published" && (
              <a
                href={`/projects/${f.slug}`}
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
          <Card title="Project">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <TextInput
                  label="Title"
                  required
                  value={f.title}
                  onChange={set("title")}
                  error={e["title"]}
                />
              </div>
              <SlugInput
                value={f.slug}
                onChange={set("slug")}
                title={f.title}
                error={e["slug"]}
                base="/projects"
              />
              <SelectInput
                label="What is this?"
                value={f.projectNature}
                onChange={set("projectNature")}
                options={[
                  { value: "concept", label: "Concept / illustrative study" },
                  { value: "in_progress", label: "Real project — in progress" },
                  { value: "completed", label: "Real project — completed" },
                ]}
                help="Only use the real-project options for verified client work you have permission to show."
              />
              <SelectInput
                label="Page layout"
                value={f.template}
                onChange={set("template")}
                options={[
                  { value: "residential", label: "Residential" },
                  { value: "villa", label: "Villa: large images first" },
                  { value: "apartment", label: "Apartment: plans first" },
                  { value: "workplace", label: "Workplace: problems and answers first" },
                  { value: "commercial", label: "Commercial" },
                  { value: "bespoke", label: "Bespoke: materials first" },
                ]}
              />
              <SelectInput
                label="Category"
                value={f.categoryId ?? ""}
                placeholder="—"
                onChange={(v) => set("categoryId")(v || null)}
                options={(cats.data ?? []).map((c) => ({ value: c.id, label: c.label }))}
              />
              <SelectInput
                label="Business vertical"
                value={f.verticalId ?? ""}
                placeholder="—"
                onChange={(v) => set("verticalId")(v || null)}
                options={(verts.data ?? []).map((v) => ({ value: v.id, label: v.name }))}
              />
              <TextInput
                label="Location"
                value={f.location}
                onChange={set("location")}
                help='For concepts, keep "(illustrative)" or "Concept".'
              />
              <TextInput
                label="Property type"
                value={f.propertyType}
                onChange={set("propertyType")}
              />
              <TextInput
                label="Area (sq ft)"
                type="number"
                value={f.areaSqft === null ? "" : String(f.areaSqft)}
                onChange={(v) => set("areaSqft")(v ? Number(v) : null)}
                error={e["areaSqft"]}
              />
              <TextInput label="Design style" value={f.designStyle} onChange={set("designStyle")} />
              <div className="md:col-span-2">
                <TextInput
                  label="Summary"
                  multiline
                  rows={2}
                  value={f.summary}
                  onChange={set("summary")}
                  error={e["summary"]}
                />
              </div>
            </div>
          </Card>
          <Card title="Story">
            <div className="space-y-4">
              <ListInput
                label="Narrative paragraphs"
                value={f.narrative}
                onChange={set("narrative")}
                help="The first paragraph is set large as an introduction."
              />
              <ListInput label="Material palette" value={f.palette} onChange={set("palette")} />
            </div>
          </Card>
          <Card title="Images">
            <div className="space-y-6">
              <MediaIdField label="Cover image" value={f.coverId} onChange={set("coverId")} />
              <GalleryField label="Gallery" value={f.galleryIds} onChange={set("galleryIds")} />
            </div>
          </Card>
          <CaseStudyEditor
            value={f.caseStudy}
            onChange={set("caseStudy")}
            concept={f.projectNature === "concept"}
            errors={e}
          />
        </div>
        <div className="space-y-6">
          <PublicationCard
            status={f.publicationStatus}
            onStatus={set("publicationStatus")}
            sortOrder={f.sortOrder}
            onSort={set("sortOrder")}
            original={original}
            extra={
              <Toggle
                label="Featured on homepage"
                help="The first four featured projects appear in Selected Work."
                checked={f.isFeatured}
                onChange={set("isFeatured")}
              />
            }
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
              type="project"
              id={id}
              disabled={readOnly}
              onRestore={(s) => {
                const p = projectInput.safeParse(s);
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
                window.confirm(
                  "Delete this project? It will be archived and removed from the website.",
                ) && del.mutate(id)
              }
            >
              Delete project
            </Button>
          )}
        </div>
      </fieldset>
    </>
  );
}
