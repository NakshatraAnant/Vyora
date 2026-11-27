import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { adminSaveVertical, adminServices, adminVerticals } from "@/functions/admin-content";
import { MediaIdField } from "@/components/admin/MediaPicker";
import { PublicationCard, SeoCard, useSave, type Pub } from "@/components/admin/forms";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  ErrorNote,
  fmtDate,
  Loading,
  PageHeader,
  SelectInput,
  Table,
  TextInput,
} from "@/components/admin/ui";
import { useCan } from "@/components/admin/session";

export const Route = createFileRoute("/admin/services/")({ component: ServicesAdmin });

type Vertical = Awaited<ReturnType<typeof adminVerticals>>[number];

function ServicesAdmin() {
  const can = useCan();
  const services = useQuery({ queryKey: ["admin", "services"], queryFn: () => adminServices() });
  const verticals = useQuery({ queryKey: ["admin", "verticals"], queryFn: () => adminVerticals() });
  const [editing, setEditing] = useState<Vertical | null>(null);
  return (
    <>
      <PageHeader
        title="Services & verticals"
        description="Launch services appear under “Available now”; planned ones under “In development”. Do not present planned capabilities as operating divisions."
        actions={
          can("catalog.write") && (
            <ButtonLink to="/admin/services/$id" params={{ id: "new" }}>
              <Plus className="h-3.5 w-3.5" /> New service
            </ButtonLink>
          )
        }
      />
      <h2 className="mb-3 font-sans text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
        Services
      </h2>
      {services.isLoading && <Loading />}
      {services.error && <ErrorNote error={services.error} />}
      {services.data && (
        <Table
          head={["Order", "Service", "Availability", "Status", "Updated"]}
          empty={services.data.length === 0}
        >
          {services.data.map((s) => (
            <tr key={s.id} className="hover:bg-muted/40">
              <td className="px-4 py-3 text-xs text-muted-foreground">{s.sortOrder}</td>
              <td className="px-4 py-3">
                <Link
                  to="/admin/services/$id"
                  params={{ id: s.id }}
                  className="font-medium hover:text-bronze"
                >
                  {s.title}
                </Link>
              </td>
              <td className="px-4 py-3">
                <Badge tone={s.availability}>
                  {s.availability === "launch" ? "Launch" : "Planned"}
                </Badge>
              </td>
              <td className="px-4 py-3">
                <Badge tone={s.publicationStatus}>{s.publicationStatus}</Badge>
              </td>
              <td className="px-4 py-3 text-xs text-muted-foreground">{fmtDate(s.updatedAt)}</td>
            </tr>
          ))}
        </Table>
      )}
      <h2 className="mb-3 mt-10 font-sans text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
        Business verticals
      </h2>
      {verticals.data && (
        <Table head={["Order", "Vertical", "Page", "Availability", "Status", ""]}>
          {verticals.data.map((v) => (
            <tr key={v.id}>
              <td className="px-4 py-3 text-xs text-muted-foreground">{v.sortOrder}</td>
              <td className="px-4 py-3 font-medium">
                {v.name}
                <div className="text-xs font-normal text-muted-foreground">{v.line}</div>
              </td>
              <td className="px-4 py-3 text-xs">{v.routePath}</td>
              <td className="px-4 py-3">
                <Badge tone={v.availability}>{v.availability}</Badge>
              </td>
              <td className="px-4 py-3">
                <Badge tone={v.publicationStatus}>{v.publicationStatus}</Badge>
              </td>
              <td className="px-4 py-3 text-right">
                {can("catalog.write") && (
                  <Button variant="secondary" onClick={() => setEditing(v)}>
                    Edit
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
      <p className="mt-2 text-xs text-muted-foreground">
        Published launch verticals appear on the homepage. Long-form copy for each vertical page is
        under Pages & settings.
      </p>
      {editing && <VerticalEditor v={editing} onDone={() => setEditing(null)} />}
    </>
  );
}

function VerticalEditor({ v, onDone }: { v: Vertical; onDone: () => void }) {
  const [f, setF] = useState({
    id: v.id,
    slug: v.slug,
    name: v.name,
    line: v.line,
    body: v.body,
    routePath: v.routePath,
    availability: v.availability,
    imageId: v.imageId,
    publicationStatus: v.publicationStatus as Pub,
    sortOrder: v.sortOrder,
    seoTitle: v.seoTitle,
    seoDescription: v.seoDescription,
  });
  const save = useSave({
    save: (d: typeof f) => adminSaveVertical({ data: d }),
    invalidate: [["admin", "verticals"]],
    isNew: false,
    label: "Vertical",
  });
  const set =
    <K extends keyof typeof f>(k: K) =>
    (val: (typeof f)[K]) =>
      setF((x) => ({ ...x, [k]: val }));
  return (
    <div className="mt-6 grid gap-6 xl:grid-cols-3">
      <Card title={`Edit ${v.name}`} className="xl:col-span-2">
        <div className="grid gap-4 md:grid-cols-2">
          <TextInput
            label="Name"
            value={f.name}
            onChange={set("name")}
            error={save.errors["name"]}
          />
          <TextInput
            label="Page path"
            value={f.routePath}
            onChange={set("routePath")}
            error={save.errors["routePath"]}
          />
          <div className="md:col-span-2">
            <TextInput label="One-line description" value={f.line} onChange={set("line")} />
          </div>
          <div className="md:col-span-2">
            <TextInput label="Description" multiline value={f.body} onChange={set("body")} />
          </div>
          <SelectInput
            label="Availability"
            value={f.availability}
            onChange={set("availability")}
            options={[
              { value: "launch", label: "Launch (operating)" },
              { value: "planned", label: "Planned (future)" },
            ]}
          />
          <MediaIdField label="Image" value={f.imageId} onChange={set("imageId")} />
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onDone}>
            Close
          </Button>
          <Button loading={save.isPending} onClick={() => save.mutate(f)}>
            Save vertical
          </Button>
        </div>
      </Card>
      <div className="space-y-6">
        <PublicationCard
          status={f.publicationStatus}
          onStatus={set("publicationStatus")}
          sortOrder={f.sortOrder}
          onSort={set("sortOrder")}
          original={v.publicationStatus as Pub}
        />
        <SeoCard
          title={f.seoTitle}
          description={f.seoDescription}
          onTitle={set("seoTitle")}
          onDescription={set("seoDescription")}
          fallbackTitle={f.name}
        />
      </div>
    </div>
  );
}
