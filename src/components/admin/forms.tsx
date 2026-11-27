/** Shared pieces for content editors: publication controls, SEO fields and save handling. */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { decodeError } from "@/lib/client-errors";
import { slugify } from "@/lib/validation";
import { useCan } from "./session";
import { Card, SelectInput, TextInput } from "./ui";

export type Pub = "draft" | "published" | "archived";

export function PublicationCard({
  status,
  onStatus,
  sortOrder,
  onSort,
  original,
  extra,
}: {
  status: Pub;
  onStatus: (s: Pub) => void;
  sortOrder: number;
  onSort: (n: number) => void;
  original: Pub | null;
  extra?: React.ReactNode;
}) {
  const can = useCan();
  const canPublish = can("content.publish");
  const options = (["draft", "published", "archived"] as const).filter(
    (s) => canPublish || s === "draft" || s === original,
  );
  return (
    <Card title="Publication">
      <div className="space-y-4">
        <SelectInput
          label="Status"
          value={status}
          onChange={onStatus}
          options={options.map((s) => ({ value: s, label: s[0]!.toUpperCase() + s.slice(1) }))}
          help={
            canPublish
              ? "Only published items appear on the website."
              : "You can save drafts. Publishing needs the content.publish permission."
          }
        />
        <TextInput
          label="Display order"
          type="number"
          value={String(sortOrder)}
          onChange={(v) => onSort(Number(v) || 0)}
          help="Lower numbers appear first."
        />
        {extra}
      </div>
    </Card>
  );
}

export function SeoCard({
  title,
  description,
  onTitle,
  onDescription,
  fallbackTitle,
}: {
  title: string;
  description: string;
  onTitle: (v: string) => void;
  onDescription: (v: string) => void;
  fallbackTitle: string;
}) {
  return (
    <Card title="Search & sharing">
      <div className="space-y-4">
        <TextInput
          label="SEO title"
          value={title}
          onChange={onTitle}
          maxLength={70}
          help={`${title.length}/70 · defaults to “${fallbackTitle || "the title"}”`}
        />
        <TextInput
          label="Meta description"
          multiline
          rows={3}
          value={description}
          onChange={onDescription}
          maxLength={170}
          help={`${description.length}/170`}
        />
      </div>
    </Card>
  );
}

export function SlugInput({
  value,
  onChange,
  title,
  error,
  base,
}: {
  value: string;
  onChange: (v: string) => void;
  title: string;
  error?: string | undefined;
  base: string;
}) {
  return (
    <TextInput
      label="URL slug"
      value={value}
      onChange={(v) => onChange(slugify(v))}
      error={error}
      help={
        <>
          Public URL: {base}
          {base.endsWith("#") ? "" : "/"}
          {value || slugify(title) || "…"}{" "}
          {!value && title && (
            <button
              type="button"
              className="ml-2 underline"
              onClick={() => onChange(slugify(title))}
            >
              Use title
            </button>
          )}
        </>
      }
    />
  );
}

/** Save mutation with toasts, field errors and post-create navigation. */
export function useSave<I, R extends { id: string }>(opts: {
  save: (input: I) => Promise<R>;
  invalidate: string[][];
  onCreatedNavigate?: (id: string) => void;
  isNew: boolean;
  label: string;
}) {
  const qc = useQueryClient();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const m = useMutation({
    mutationFn: opts.save,
    onSuccess: async (r) => {
      setErrors({});
      toast.success(`${opts.label} saved`);
      await Promise.all(opts.invalidate.map((k) => qc.invalidateQueries({ queryKey: k })));
      if (opts.isNew && opts.onCreatedNavigate) opts.onCreatedNavigate(r.id);
    },
    onError: (e) => {
      const d = decodeError(e);
      setErrors(d.fieldErrors ?? {});
      toast.error(d.message);
    },
  });
  return { ...m, errors };
}

export function useDelete(opts: {
  remove: (id: string) => Promise<unknown>;
  invalidate: string[][];
  after: () => void;
  label: string;
}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: opts.remove,
    onSuccess: async () => {
      toast.success(`${opts.label} deleted`);
      await Promise.all(opts.invalidate.map((k) => qc.invalidateQueries({ queryKey: k })));
      opts.after();
    },
    onError: (e) => toast.error(decodeError(e).message),
  });
}

export { useNavigate };
