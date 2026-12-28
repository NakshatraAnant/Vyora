import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { adminRevision, adminRevisions } from "@/functions/admin-content";
import { decodeError } from "@/lib/client-errors";
import type { Json } from "@/lib/validation";
import { Button, Card, fmtDate } from "./ui";

/** Earlier versions. Restoring only fills the form; nothing changes on the site until Save. */
export function HistoryCard({
  type,
  id,
  onRestore,
  disabled,
}: {
  type: "site_content" | "project" | "article" | "material" | "landing_page";
  id: string;
  onRestore: (snapshot: Record<string, Json>) => void;
  disabled?: boolean;
}) {
  const [all, setAll] = useState(false);
  const q = useQuery({
    queryKey: ["admin", "revisions", type, id],
    queryFn: () => adminRevisions({ data: { type, id } }),
  });
  const load = useMutation({
    mutationFn: (rid: string) => adminRevision({ data: { id: rid } }),
    onSuccess: (r) => {
      onRestore(r.snapshot);
      toast.success("Earlier version loaded into the form. Save to keep it.");
    },
    onError: (e) => toast.error(decodeError(e).message),
  });
  const items = q.data ?? [];
  return (
    <Card title="Earlier versions">
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {q.isLoading ? "Loading…" : "None yet. Each save keeps the version before it."}
        </p>
      ) : (
        <ul className="divide-y divide-border text-sm">
          {(all ? items : items.slice(0, 5)).map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2">
              <span>
                {fmtDate(r.at, true)}
                <span className="block text-xs text-muted-foreground">
                  replaced by {r.by ?? "a former user"}
                </span>
              </span>
              {!disabled && (
                <Button
                  variant="secondary"
                  loading={load.isPending && load.variables === r.id}
                  onClick={() => load.mutate(r.id)}
                >
                  Load
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {items.length > 5 && !all && (
        <button type="button" className="mt-3 text-xs underline" onClick={() => setAll(true)}>
          Show all {items.length}
        </button>
      )}
    </Card>
  );
}
