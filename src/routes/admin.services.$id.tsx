import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  adminDeleteService,
  adminProjectOptionsFn,
  adminSaveService,
  adminService,
  adminVerticals,
} from "@/functions/admin-content";
import type { ServiceForm } from "@/lib/schemas";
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
  ListInput,
  Loading,
  PageHeader,
  SelectInput,
  TextInput,
} from "@/components/admin/ui";
import { useCan } from "@/components/admin/session";

export const Route = createFileRoute("/admin/services/$id")({ component: ServiceEditor });

type Form = ServiceForm;
const EMPTY: Form = {
  slug: "",
  title: "",
  description: "",
  scope: [],
  deliverables: [],
  relatedLabels: [],
  availability: "launch",
  verticalId: null,
  imageId: null,
  relatedProjectIds: [],
  publicationStatus: "draft",
  sortOrder: 100,
  seoTitle: "",
  seoDescription: "",
};

function ServiceEditor() {
  const { id } = Route.useParams();
  const isNew = id === "new";
  const navigate = useNavigate();
  const can = useCan();
  const q = useQuery({
    queryKey: ["admin", "service", id],
    queryFn: () => adminService({ data: { id } }),
    enabled: !isNew,
  });
  const verts = useQuery({ queryKey: ["admin", "verticals"], queryFn: () => adminVerticals() });
  const projects = useQuery({
    queryKey: ["admin", "project-options"],
    queryFn: () => adminProjectOptionsFn(),
  });
  const [f, setF] = useState<Form>(EMPTY);
  const [original, setOriginal] = useState<Pub | null>(null);
  useEffect(() => {
    if (!q.data) return;
    const s = q.data;
    setF({
      id: s.id,
      slug: s.slug,
      title: s.title,
      description: s.description,
      scope: s.scope,
      deliverables: s.deliverables,
      relatedLabels: s.relatedLabels,
      availability: s.availability,
      verticalId: s.verticalId,
      imageId: s.imageId,
      relatedProjectIds: s.relatedProjectIds,
      publicationStatus: s.publicationStatus,
      sortOrder: s.sortOrder,
      seoTitle: s.seoTitle,
      seoDescription: s.seoDescription,
    });
    setOriginal(s.publicationStatus);
  }, [q.data]);
  const set =
    <K extends keyof Form>(k: K) =>
    (v: Form[K]) =>
      setF((x) => ({ ...x, [k]: v }));
  const save = useSave({
    save: (d: Form) => adminSaveService({ data: d }),
    invalidate: [
      ["admin", "services"],
      ["admin", "service", id],
    ],
    isNew,
    label: "Service",
    onCreatedNavigate: (nid) =>
      void navigate({ to: "/admin/services/$id", params: { id: nid }, replace: true }),
  });
  const del = useDelete({
    remove: (sid) => adminDeleteService({ data: { id: sid } }),
    invalidate: [["admin", "services"]],
    after: () => void navigate({ to: "/admin/services" }),
    label: "Service",
  });
  if (!isNew && q.isLoading) return <Loading />;
  if (!isNew && q.error) return <ErrorNote error={q.error} />;
  const readOnly = !can("catalog.write");
  return (
    <>
      <PageHeader
        back={{ to: "/admin/services", label: "Services" }}
        title={isNew ? "New service" : f.title}
        actions={
          !readOnly && (
            <Button loading={save.isPending} onClick={() => save.mutate(f)}>
              Save
            </Button>
          )
        }
      />
      <fieldset disabled={readOnly} className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="Service">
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
                base="/what-we-do#"
              />
              <SelectInput
                label="Availability"
                value={f.availability}
                onChange={set("availability")}
                options={[
                  { value: "launch", label: "Launch — offered now" },
                  { value: "planned", label: "Planned — in development" },
                ]}
              />
              <SelectInput
                label="Business vertical"
                value={f.verticalId ?? ""}
                placeholder="—"
                onChange={(v) => set("verticalId")(v || null)}
                options={(verts.data ?? []).map((v) => ({ value: v.id, label: v.name }))}
              />
              <MediaIdField label="Image" value={f.imageId} onChange={set("imageId")} />
              <div className="md:col-span-2">
                <TextInput
                  label="Description"
                  multiline
                  value={f.description}
                  onChange={set("description")}
                  help="If architectural design is involved, state that it is undertaken with independent registered architects."
                />
              </div>
            </div>
          </Card>
          <Card title="Scope & deliverables">
            <div className="grid gap-6 md:grid-cols-2">
              <ListInput label="Scope of work" value={f.scope} onChange={set("scope")} />
              <ListInput
                label="Key deliverables"
                value={f.deliverables}
                onChange={set("deliverables")}
              />
              <ListInput
                label="Related services (labels)"
                value={f.relatedLabels}
                onChange={set("relatedLabels")}
              />
              <Field label="Related projects">
                {() => (
                  <div className="max-h-56 space-y-1 overflow-y-auto rounded-sm border border-border p-2 text-sm">
                    {(projects.data ?? []).map((p) => (
                      <label key={p.id} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={f.relatedProjectIds.includes(p.id)}
                          onChange={(e) =>
                            set("relatedProjectIds")(
                              e.target.checked
                                ? [...f.relatedProjectIds, p.id]
                                : f.relatedProjectIds.filter((x) => x !== p.id),
                            )
                          }
                        />
                        {p.title}
                      </label>
                    ))}
                  </div>
                )}
              </Field>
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
          {!isNew && !readOnly && (
            <Button
              variant="danger"
              className="w-full"
              loading={del.isPending}
              onClick={() => window.confirm("Delete this service?") && del.mutate(id)}
            >
              Delete service
            </Button>
          )}
        </div>
      </fieldset>
    </>
  );
}
