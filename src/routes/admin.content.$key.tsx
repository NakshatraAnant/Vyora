import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { adminGetBlock, adminResetBlock, adminSaveBlock } from "@/functions/admin-content";
import { decodeError } from "@/lib/client-errors";
import type { Json } from "@/lib/validation";
import { HistoryCard } from "@/components/admin/HistoryCard";
import { BlockFields } from "@/components/admin/BlockEditor";
import { Button, Card, ErrorNote, Loading, PageHeader } from "@/components/admin/ui";
import { useCan } from "@/components/admin/session";

export const Route = createFileRoute("/admin/content/$key")({ component: BlockPage });

const PREVIEW: Record<string, string> = {
  "page.home": "/",
  "page.about": "/about",
  "page.what-we-do": "/what-we-do",
  "page.homes": "/homes",
  "page.atelier": "/atelier",
  "page.workplace": "/workplace",
  "page.projects": "/projects",
  "page.materials": "/materials",
  "page.insights": "/insights",
  "page.contact": "/contact",
  "page.philosophy": "/philosophy",
  "page.process": "/process",
  "page.faqs": "/faqs",
  "page.consultation": "/consultation",
  "page.estimate": "/estimate",
  "page.brief": "/brief",
  "page.inspiration": "/inspiration",
  "page.partners": "/partners",
  "page.locations": "/locations",
  "page.privacy": "/privacy",
  "page.terms": "/terms",
  "page.service-scope": "/service-scope",
  "page.cancellation": "/cancellation",
  "page.disclosures": "/disclosures",
};

function BlockPage() {
  const { key } = Route.useParams();
  const can = useCan();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin", "block", key],
    queryFn: () => adminGetBlock({ data: { key } }),
  });
  const [value, setValue] = useState<Record<string, Json> | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => {
    if (q.data) setValue(q.data.value);
  }, [q.data]);
  const done = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["admin", "block", key] }),
      qc.invalidateQueries({ queryKey: ["admin", "blocks"] }),
      qc.invalidateQueries({ queryKey: ["admin", "revisions", "site_content", key] }),
    ]);
  };
  const save = useMutation({
    mutationFn: () => adminSaveBlock({ data: { key, value: value! } }),
    onSuccess: async () => {
      setErrors({});
      toast.success("Saved — the website is updated");
      await done();
    },
    onError: (e) => {
      const d = decodeError(e);
      setErrors(d.fieldErrors ?? {});
      toast.error(d.message);
    },
  });
  const reset = useMutation({
    mutationFn: () => adminResetBlock({ data: { key } }),
    onSuccess: async () => {
      toast.success("Restored original copy");
      await done();
    },
    onError: (e) => toast.error(decodeError(e).message),
  });

  if (q.isLoading || !value) return q.error ? <ErrorNote error={q.error} /> : <Loading />;
  if (!q.data) return null;
  const readOnly = !can("site.write");
  return (
    <>
      <PageHeader
        back={{ to: "/admin/content", label: "Pages & settings" }}
        title={q.data.spec.label}
        description={q.data.spec.description}
        actions={
          <>
            {PREVIEW[key] && (
              <a href={PREVIEW[key]} target="_blank" rel="noopener" className="text-xs underline">
                View page
              </a>
            )}
            {!readOnly && (
              <Button
                variant="ghost"
                loading={reset.isPending}
                onClick={() =>
                  window.confirm(
                    "Restore the original copy for this block? Your edits will be lost.",
                  ) && reset.mutate()
                }
              >
                Restore original
              </Button>
            )}
            {!readOnly && (
              <Button loading={save.isPending} onClick={() => save.mutate()}>
                Save
              </Button>
            )}
          </>
        }
      />
      {errors["_"] && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {errors["_"]}
        </p>
      )}
      <Card>
        <fieldset disabled={readOnly}>
          <BlockFields
            fields={q.data.spec.fields}
            value={value}
            onChange={setValue}
            errors={errors}
          />
        </fieldset>
      </Card>
      <div className="mt-6 max-w-xl">
        <HistoryCard type="site_content" id={key} disabled={readOnly} onRestore={setValue} />
      </div>
    </>
  );
}
