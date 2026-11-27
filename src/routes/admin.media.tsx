import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  adminDeleteMedia,
  adminMedia,
  adminMediaFolders,
  adminMediaUsage,
  adminUpdateMedia,
} from "@/functions/admin-content";
import { decodeError } from "@/lib/client-errors";
import { imageSrc } from "@/lib/media";
import type { MediaItem } from "@/server/modules/media.service.server";
import { uploadFile } from "@/components/admin/MediaPicker";
import {
  Badge,
  Button,
  Card,
  ErrorNote,
  fmtDate,
  inputCls,
  Loading,
  PageHeader,
  Pagination,
  TextInput,
} from "@/components/admin/ui";
import { useCan } from "@/components/admin/session";

export const Route = createFileRoute("/admin/media")({ component: MediaLibrary });

function MediaLibrary() {
  const can = useCan();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [folder, setFolder] = useState("");
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const folders = useQuery({
    queryKey: ["admin", "media-folders"],
    queryFn: () => adminMediaFolders(),
  });
  const list = useQuery({
    queryKey: ["admin", "media", { page, q, folder }],
    queryFn: () =>
      adminMedia({
        data: { page, pageSize: 36, ...(q ? { q } : {}), ...(folder ? { folder } : {}) },
      }),
    placeholderData: keepPreviousData,
  });
  const onUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    let ok = 0;
    for (const f of Array.from(files)) {
      try {
        await uploadFile(f, "", "uploads");
        ok++;
      } catch (e) {
        toast.error(`${f.name}: ${e instanceof Error ? e.message : "upload failed"}`);
      }
    }
    if (ok) toast.success(`${ok} uploaded. Add alt text so images are accessible.`);
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
    await qc.invalidateQueries({ queryKey: ["admin", "media"] });
    await qc.invalidateQueries({ queryKey: ["admin", "media-folders"] });
  };
  return (
    <>
      <PageHeader
        title="Media library"
        description="Images are stored in object storage, never in the database. Built-in site images are listed so they can be reused and given alt text."
        actions={
          can("media.write") && (
            <>
              <input
                ref={fileRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void onUpload(e.target.files)}
              />
              <Button loading={uploading} onClick={() => fileRef.current?.click()}>
                <Upload className="h-3.5 w-3.5" /> Upload images
              </Button>
            </>
          )
        }
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <input
          className={`${inputCls} max-w-xs`}
          placeholder="Search filename or alt text"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          aria-label="Search media"
        />
        <select
          className={`${inputCls} max-w-[12rem]`}
          value={folder}
          onChange={(e) => {
            setFolder(e.target.value);
            setPage(1);
          }}
          aria-label="Folder"
        >
          <option value="">All folders</option>
          {folders.data?.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div>
          {list.isLoading && <Loading />}
          {list.error && <ErrorNote error={list.error} />}
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {list.data?.items.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => setSelected(m)}
                  className={`block w-full overflow-hidden rounded-sm border-2 ${selected?.id === m.id ? "border-bronze" : "border-transparent"}`}
                  aria-label={`Select ${m.filename}`}
                >
                  <img
                    src={imageSrc(m.ref)}
                    alt={m.alt}
                    loading="lazy"
                    className="aspect-square w-full object-cover"
                  />
                </button>
                <p className="mt-1 truncate text-[0.65rem] text-muted-foreground">
                  {m.filename}
                  {!m.alt && <span className="text-amber-700"> · no alt</span>}
                </p>
              </li>
            ))}
          </ul>
          {list.data && (
            <Pagination page={page} pageSize={36} total={list.data.total} onPage={setPage} />
          )}
        </div>
        {selected && (
          <MediaDetails key={selected.id} item={selected} onClose={() => setSelected(null)} />
        )}
      </div>
    </>
  );
}

function MediaDetails({ item, onClose }: { item: MediaItem; onClose: () => void }) {
  const can = useCan();
  const qc = useQueryClient();
  const [f, setF] = useState({ alt: item.alt, caption: item.caption, folder: item.folder });
  const usage = useQuery({
    queryKey: ["admin", "media-usage", item.id],
    queryFn: () => adminMediaUsage({ data: { id: item.id } }),
  });
  const save = useMutation({
    mutationFn: () => adminUpdateMedia({ data: { id: item.id, ...f } }),
    onSuccess: async () => {
      toast.success("Saved");
      await qc.invalidateQueries({ queryKey: ["admin", "media"] });
    },
    onError: (e) => toast.error(decodeError(e).message),
  });
  const del = useMutation({
    mutationFn: () => adminDeleteMedia({ data: { id: item.id } }),
    onSuccess: async () => {
      toast.success("Deleted");
      onClose();
      await qc.invalidateQueries({ queryKey: ["admin", "media"] });
    },
    onError: (e) => toast.error(decodeError(e).message),
  });
  return (
    <Card title="Details" className="h-fit xl:sticky xl:top-6">
      <img src={imageSrc(item.ref)} alt={item.alt} className="mb-4 w-full rounded-sm" />
      <dl className="mb-4 grid grid-cols-2 gap-2 text-xs">
        <dt className="text-muted-foreground">File</dt>
        <dd className="truncate">{item.filename}</dd>
        <dt className="text-muted-foreground">Type</dt>
        <dd>
          <Badge tone={item.kind === "bundled" ? "planned" : "active"}>
            {item.kind === "bundled" ? "Built-in" : "Upload"}
          </Badge>
        </dd>
        {item.width && (
          <>
            <dt className="text-muted-foreground">Size</dt>
            <dd>
              {item.width}×{item.height}
              {item.sizeBytes ? ` · ${Math.round(item.sizeBytes / 1024)} KB` : ""}
            </dd>
          </>
        )}
        <dt className="text-muted-foreground">Added</dt>
        <dd>{fmtDate(item.createdAt)}</dd>
      </dl>
      <fieldset disabled={!can("media.write")} className="space-y-3">
        <TextInput
          label="Alt text"
          value={f.alt}
          onChange={(v) => setF({ ...f, alt: v })}
          help="Describe the image for screen readers and search engines."
        />
        <TextInput label="Caption" value={f.caption} onChange={(v) => setF({ ...f, caption: v })} />
        <TextInput
          label="Folder"
          value={f.folder}
          onChange={(v) => setF({ ...f, folder: v.toLowerCase().replace(/[^a-z0-9-]/g, "") })}
        />
        {can("media.write") && (
          <Button className="w-full" loading={save.isPending} onClick={() => save.mutate()}>
            Save details
          </Button>
        )}
      </fieldset>
      <div className="mt-5 border-t border-border pt-4 text-xs">
        <p className="mb-2 font-medium uppercase tracking-[0.12em] text-muted-foreground">
          Used in
        </p>
        {usage.data?.length ? (
          <ul className="space-y-1">
            {usage.data.map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">
            {usage.isLoading ? "Checking…" : "Not used anywhere."}
          </p>
        )}
      </div>
      {can("media.delete") && item.kind === "upload" && (
        <Button
          variant="danger"
          className="mt-4 w-full"
          disabled={!!usage.data?.length}
          loading={del.isPending}
          onClick={() =>
            window.confirm("Delete this image permanently from storage?") && del.mutate()
          }
        >
          Delete image
        </Button>
      )}
    </Card>
  );
}
