/** Media library picker + uploader used by every image field in the admin. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { adminMedia, adminMediaLookup } from "@/functions/admin-content";
import { imageSrc } from "@/lib/media";
import type { MediaItem } from "@/server/modules/media.service.server";
import { Button, Field, IconBtn, inputCls, Pagination } from "./ui";

export async function uploadFile(file: File, alt: string, folder: string): Promise<MediaItem> {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("alt", alt);
  fd.append("folder", folder);
  const res = await fetch("/api/admin/media", {
    method: "POST",
    body: fd,
    credentials: "same-origin",
  });
  const body = (await res.json().catch(() => ({}))) as { item?: MediaItem; error?: string };
  if (!res.ok || !body.item) throw new Error(body.error ?? "Upload failed.");
  return body.item;
}

export function MediaDialog({
  open,
  onClose,
  onPick,
  multiple = false,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (items: MediaItem[]) => void;
  multiple?: boolean;
}) {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<MediaItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();
  const list = useQuery({
    queryKey: ["admin", "media", { page, q }],
    queryFn: () => adminMedia({ data: { page, pageSize: 24, ...(q ? { q } : {}) } }),
    enabled: open,
  });
  if (!open) return null;

  const onUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      const done: MediaItem[] = [];
      for (const f of Array.from(files))
        done.push(
          await uploadFile(
            f,
            f.name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " "),
            "uploads",
          ),
        );
      toast.success(`${done.length} image${done.length > 1 ? "s" : ""} uploaded`);
      await qc.invalidateQueries({ queryKey: ["admin", "media"] });
      setSelected((s) => (multiple ? [...s, ...done] : done.slice(-1)));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };
  const toggle = (m: MediaItem) =>
    setSelected((s) =>
      s.some((x) => x.id === m.id) ? s.filter((x) => x.id !== m.id) : multiple ? [...s, m] : [m],
    );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Choose image"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/60 p-4"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-sm bg-background shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="text-2xl">Media library</h2>
          <IconBtn label="Close" onClick={onClose}>
            <X className="h-4 w-4" />
          </IconBtn>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3">
          <input
            className={`${inputCls} max-w-xs`}
            placeholder="Search filename or alt text"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple={multiple}
            className="hidden"
            onChange={(e) => void onUpload(e.target.files)}
          />
          <Button variant="secondary" loading={uploading} onClick={() => fileRef.current?.click()}>
            <Upload className="h-3.5 w-3.5" /> Upload
          </Button>
          <span className="text-xs text-muted-foreground">JPEG, PNG or WebP · up to 10 MB</span>
        </div>
        <div className="flex-1 overflow-y-auto p-5">
          {list.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
          {list.error && <p className="text-sm text-destructive">Could not load media.</p>}
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
            {list.data?.items.map((m) => {
              const on = selected.some((x) => x.id === m.id);
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => toggle(m)}
                    aria-pressed={on}
                    title={m.alt || m.filename}
                    className={`block w-full overflow-hidden rounded-sm border-2 ${on ? "border-bronze" : "border-transparent"}`}
                  >
                    <img
                      src={imageSrc(m.ref)}
                      alt={m.alt}
                      loading="lazy"
                      className="aspect-square w-full object-cover"
                    />
                  </button>
                  <p className="mt-1 truncate text-[0.65rem] text-muted-foreground">{m.filename}</p>
                </li>
              );
            })}
          </ul>
          {list.data && (
            <Pagination page={page} pageSize={24} total={list.data.total} onPage={setPage} />
          )}
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!selected.length}
            onClick={() => {
              onPick(selected);
              setSelected([]);
              onClose();
            }}
          >
            Use {selected.length > 1 ? `${selected.length} images` : "image"}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Single image stored as a media id (FK fields: covers, images). */
export function MediaIdField({
  label,
  value,
  onChange,
  help,
}: {
  label: string;
  value: string | null;
  onChange: (id: string | null) => void;
  help?: string;
}) {
  const [open, setOpen] = useState(false);
  const lookup = useQuery({
    queryKey: ["admin", "media-lookup", value],
    queryFn: () => adminMediaLookup({ data: { ids: value ? [value] : [] } }),
    enabled: !!value,
  });
  const item = lookup.data?.[0];
  return (
    <Field label={label} help={help}>
      {() => (
        <div className="flex items-center gap-3">
          <div className="h-20 w-28 overflow-hidden rounded-sm border border-border bg-muted">
            {item ? (
              <img src={imageSrc(item.ref)} alt={item.alt} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground">
                <ImagePlus className="h-5 w-5" />
              </div>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <Button variant="secondary" onClick={() => setOpen(true)}>
              {value ? "Change" : "Choose image"}
            </Button>
            {value && (
              <button
                type="button"
                className="text-left text-xs text-muted-foreground underline"
                onClick={() => onChange(null)}
              >
                Remove
              </button>
            )}
          </div>
          <MediaDialog
            open={open}
            onClose={() => setOpen(false)}
            onPick={(m) => m[0] && onChange(m[0].id)}
          />
        </div>
      )}
    </Field>
  );
}

/** Image stored as a reference string ("living" or "media:<uuid>") — used in content blocks. */
export function MediaRefField({
  label,
  value,
  onChange,
  help,
}: {
  label: string;
  value: string;
  onChange: (ref: string) => void;
  help?: string | undefined;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Field label={label} help={help}>
      {() => (
        <div className="flex items-center gap-3">
          <div className="h-20 w-28 overflow-hidden rounded-sm border border-border bg-muted">
            {value ? (
              <img src={imageSrc(value)} alt="" className="h-full w-full object-cover" />
            ) : null}
          </div>
          <Button variant="secondary" onClick={() => setOpen(true)}>
            Change
          </Button>
          <MediaDialog
            open={open}
            onClose={() => setOpen(false)}
            onPick={(m) => m[0] && onChange(m[0].ref)}
          />
        </div>
      )}
    </Field>
  );
}

/** Ordered gallery of media ids. */
export function GalleryField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const lookup = useQuery({
    queryKey: ["admin", "media-lookup", ...value],
    queryFn: () => adminMediaLookup({ data: { ids: value } }),
    enabled: value.length > 0,
  });
  const byId = new Map((lookup.data ?? []).map((m) => [m.id, m]));
  return (
    <Field label={label} help="The first image is shown wide. Use the arrows to reorder.">
      {() => (
        <div>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {value.map((id, i) => {
              const m = byId.get(id);
              return (
                <li key={id} className="group relative">
                  <div className="aspect-square overflow-hidden rounded-sm border border-border bg-muted">
                    {m && (
                      <img
                        src={imageSrc(m.ref)}
                        alt={m.alt}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="mt-1 flex gap-1">
                    <IconBtn
                      label="Move left"
                      disabled={i === 0}
                      onClick={() => {
                        const c = [...value];
                        [c[i - 1], c[i]] = [c[i]!, c[i - 1]!];
                        onChange(c);
                      }}
                    >
                      ←
                    </IconBtn>
                    <IconBtn
                      label="Move right"
                      disabled={i === value.length - 1}
                      onClick={() => {
                        const c = [...value];
                        [c[i + 1], c[i]] = [c[i]!, c[i + 1]!];
                        onChange(c);
                      }}
                    >
                      →
                    </IconBtn>
                    <IconBtn
                      label="Remove from gallery"
                      onClick={() => onChange(value.filter((x) => x !== id))}
                    >
                      <X className="h-3.5 w-3.5" />
                    </IconBtn>
                  </div>
                </li>
              );
            })}
          </ul>
          <Button variant="secondary" className="mt-3" onClick={() => setOpen(true)}>
            <ImagePlus className="h-3.5 w-3.5" /> Add images
          </Button>
          <MediaDialog
            open={open}
            multiple
            onClose={() => setOpen(false)}
            onPick={(ms) =>
              onChange([...value, ...ms.map((m) => m.id).filter((id) => !value.includes(id))])
            }
          />
        </div>
      )}
    </Field>
  );
}
