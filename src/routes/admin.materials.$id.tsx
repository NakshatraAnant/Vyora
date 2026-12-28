import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import {
  adminDeleteMaterial,
  adminMaterial,
  adminProjectOptionsFn,
  adminSaveMaterial,
  adminSuppliers,
  adminTerms,
} from "@/functions/admin-content";
import { materialInput, type MaterialForm } from "@/lib/schemas";
import { HistoryCard } from "@/components/admin/HistoryCard";
import { MediaIdField } from "@/components/admin/MediaPicker";
import { PublicationCard, SlugInput, useDelete, useSave, type Pub } from "@/components/admin/forms";
import {
  Button,
  Card,
  ErrorNote,
  Field,
  IconBtn,
  inputCls,
  ListInput,
  Loading,
  PageHeader,
  SelectInput,
  TextInput,
} from "@/components/admin/ui";
import { useCan } from "@/components/admin/session";

export const Route = createFileRoute("/admin/materials/$id")({ component: MaterialEditor });

type Form = MaterialForm;
const EMPTY: Form = {
  slug: "",
  name: "",
  categoryId: null,
  origin: "",
  description: "",
  imageId: null,
  specifications: [],
  applications: [],
  finishes: [],
  colours: [],
  properties: [],
  supplierId: null,
  availability: "in_library",
  relatedProjectIds: [],
  publicationStatus: "draft",
  sortOrder: 100,
};

function MaterialEditor() {
  const { id } = Route.useParams();
  const isNew = id === "new";
  const navigate = useNavigate();
  const can = useCan();
  const q = useQuery({
    queryKey: ["admin", "material", id],
    queryFn: () => adminMaterial({ data: { id } }),
    enabled: !isNew,
  });
  const cats = useQuery({
    queryKey: ["admin", "terms", "material_category"],
    queryFn: () => adminTerms({ data: { taxonomy: "material_category" } }),
  });
  const sups = useQuery({ queryKey: ["admin", "suppliers"], queryFn: () => adminSuppliers() });
  const projects = useQuery({
    queryKey: ["admin", "project-options"],
    queryFn: () => adminProjectOptionsFn(),
  });
  const [f, setF] = useState<Form>(EMPTY);
  const [original, setOriginal] = useState<Pub | null>(null);
  useEffect(() => {
    if (!q.data) return;
    const m = q.data;
    setF({
      id: m.id,
      slug: m.slug,
      name: m.name,
      categoryId: m.categoryId,
      origin: m.origin,
      description: m.description,
      imageId: m.imageId,
      specifications: m.specifications,
      applications: m.applications,
      finishes: m.finishes,
      colours: m.colours,
      properties: m.properties,
      supplierId: m.supplierId,
      availability: m.availability,
      relatedProjectIds: m.relatedProjectIds,
      publicationStatus: m.publicationStatus,
      sortOrder: m.sortOrder,
    });
    setOriginal(m.publicationStatus);
  }, [q.data]);
  const set =
    <K extends keyof Form>(k: K) =>
    (v: Form[K]) =>
      setF((x) => ({ ...x, [k]: v }));
  const save = useSave({
    save: (d: Form) => adminSaveMaterial({ data: d }),
    invalidate: [
      ["admin", "materials"],
      ["admin", "material", id],
    ],
    isNew,
    label: "Material",
    onCreatedNavigate: (nid) =>
      void navigate({ to: "/admin/materials/$id", params: { id: nid }, replace: true }),
  });
  const del = useDelete({
    remove: (mid) => adminDeleteMaterial({ data: { id: mid } }),
    invalidate: [["admin", "materials"]],
    after: () => void navigate({ to: "/admin/materials" }),
    label: "Material",
  });
  if (!isNew && q.isLoading) return <Loading />;
  if (!isNew && q.error) return <ErrorNote error={q.error} />;
  const readOnly = !can("materials.write");
  return (
    <>
      <PageHeader
        back={{ to: "/admin/materials", label: "Materials" }}
        title={isNew ? "New material" : f.name}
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
          <Card title="Material">
            <div className="grid gap-4 md:grid-cols-2">
              <TextInput
                label="Name"
                required
                value={f.name}
                onChange={set("name")}
                error={save.errors["name"]}
              />
              <SlugInput
                value={f.slug}
                onChange={set("slug")}
                title={f.name}
                error={save.errors["slug"]}
                base="/materials#"
              />
              <SelectInput
                label="Category"
                value={f.categoryId ?? ""}
                placeholder="—"
                onChange={(v) => set("categoryId")(v || null)}
                options={(cats.data ?? []).map((c) => ({ value: c.id, label: c.label }))}
              />
              <TextInput label="Origin / types" value={f.origin} onChange={set("origin")} />
              <div className="md:col-span-2">
                <TextInput
                  label="Description"
                  multiline
                  value={f.description}
                  onChange={set("description")}
                />
              </div>
              <MediaIdField label="Image" value={f.imageId} onChange={set("imageId")} />
              <SelectInput
                label="Availability"
                value={f.availability}
                onChange={set("availability")}
                options={[
                  { value: "in_library", label: "In library" },
                  { value: "on_request", label: "Available on request" },
                  { value: "discontinued", label: "Discontinued" },
                ]}
              />
            </div>
          </Card>
          <Card title="Specification">
            <Field label="Specifications">
              {() => (
                <div className="space-y-2">
                  {f.specifications.map((s, i) => (
                    <div key={i} className="flex gap-2">
                      <input
                        className={inputCls}
                        placeholder="Property (e.g. Thickness)"
                        value={s.label}
                        onChange={(e) =>
                          set("specifications")(
                            f.specifications.map((x, j) =>
                              j === i ? { ...x, label: e.target.value } : x,
                            ),
                          )
                        }
                      />
                      <input
                        className={inputCls}
                        placeholder="Value (e.g. 18 mm)"
                        value={s.value}
                        onChange={(e) =>
                          set("specifications")(
                            f.specifications.map((x, j) =>
                              j === i ? { ...x, value: e.target.value } : x,
                            ),
                          )
                        }
                      />
                      <IconBtn
                        label="Remove"
                        onClick={() =>
                          set("specifications")(f.specifications.filter((_, j) => j !== i))
                        }
                      >
                        <X className="h-3.5 w-3.5" />
                      </IconBtn>
                    </div>
                  ))}
                  <Button
                    variant="secondary"
                    onClick={() =>
                      set("specifications")([...f.specifications, { label: "", value: "" }])
                    }
                  >
                    <Plus className="h-3.5 w-3.5" /> Add specification
                  </Button>
                </div>
              )}
            </Field>
            <div className="mt-6 grid gap-6 md:grid-cols-2">
              <ListInput
                label="Applications"
                value={f.applications}
                onChange={set("applications")}
              />
              <ListInput label="Finishes" value={f.finishes} onChange={set("finishes")} />
              <ListInput label="Colours" value={f.colours} onChange={set("colours")} />
              <ListInput label="Properties" value={f.properties} onChange={set("properties")} />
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
          <Card title="Sourcing (internal)">
            <SelectInput
              label="Supplier"
              value={f.supplierId ?? ""}
              placeholder="—"
              onChange={(v) => set("supplierId")(v || null)}
              options={(sups.data ?? [])
                .filter((s) => s.isActive || s.id === f.supplierId)
                .map((s) => ({ value: s.id, label: s.name }))}
              help="Never shown on the public site."
            />
          </Card>
          <Card title="Related projects">
            <div className="max-h-56 space-y-1 overflow-y-auto text-sm">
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
                  />{" "}
                  {p.title}
                </label>
              ))}
            </div>
          </Card>
          {!isNew && (
            <HistoryCard
              type="material"
              id={id}
              disabled={readOnly}
              onRestore={(s) => {
                const p = materialInput.safeParse(s);
                if (p.success) setF({ ...p.data, id });
              }}
            />
          )}
          {!isNew && !readOnly && (
            <Button
              variant="danger"
              className="w-full"
              loading={del.isPending}
              onClick={() => window.confirm("Delete this material?") && del.mutate(id)}
            >
              Delete material
            </Button>
          )}
        </div>
      </fieldset>
    </>
  );
}
