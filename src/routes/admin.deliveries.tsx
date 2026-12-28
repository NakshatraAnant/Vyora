import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { adminDeliveries, adminRetryDelivery } from "@/functions/admin-ops";
import { decodeError } from "@/lib/client-errors";
import {
  Badge,
  Button,
  ErrorNote,
  fmtDate,
  Loading,
  PageHeader,
  Pagination,
  Table,
} from "@/components/admin/ui";
import { DELIVERY_LABEL, deliveryTone } from "@/components/admin/lead-bits";

export const Route = createFileRoute("/admin/deliveries")({ component: Deliveries });

const STATUSES = ["pending", "sent", "dead", "skipped"] as const;
type Status = (typeof STATUSES)[number];

function Deliveries() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<Status | undefined>();
  const q = useQuery({
    queryKey: ["admin", "deliveries", page, status],
    queryFn: () => adminDeliveries({ data: { page, ...(status ? { status } : {}) } }),
    placeholderData: keepPreviousData,
  });
  const retry = useMutation({
    mutationFn: (id: string) => adminRetryDelivery({ data: { id } }),
    onSuccess: () => {
      toast.success("Queued to send again");
      void qc.invalidateQueries({ queryKey: ["admin", "deliveries"] });
    },
    onError: (e) => toast.error(decodeError(e).message),
  });
  const counts = q.data?.counts ?? {};
  return (
    <>
      <PageHeader
        title="Message log"
        description="Every email and CRM update about a lead. A message that fails is retried automatically, then kept here so you can send it again. The lead itself is always safe."
      />
      {q.data && !q.data.emailConnected && (
        <p className="mb-6 border-l-2 border-bronze bg-card p-4 text-sm">
          Email isn't connected yet, so messages are waiting here. They go out once an email service
          is set up. See docs/DEPLOYMENT.md.
        </p>
      )}
      {q.data?.warnings.map((w) => (
        <p key={w} className="mb-3 text-sm text-muted-foreground">
          {w}
        </p>
      ))}
      <div className="mb-4 flex flex-wrap gap-2">
        {[undefined, ...STATUSES].map((s) => (
          <button
            key={s ?? "all"}
            type="button"
            aria-pressed={status === s}
            onClick={() => {
              setStatus(s);
              setPage(1);
            }}
            className={`rounded-sm border px-3 py-1.5 text-sm ${status === s ? "border-primary bg-primary text-primary-foreground" : "border-input hover:border-foreground"}`}
          >
            {s ? `${DELIVERY_LABEL[s]} (${counts[s] ?? 0})` : "All"}
          </button>
        ))}
      </div>
      {q.isLoading && <Loading />}
      {q.error && <ErrorNote error={q.error} onRetry={() => void q.refetch()} />}
      {q.data && (
        <>
          <Table
            head={["Message", "To", "Status", "Tries", "When", ""]}
            empty={q.data.items.length === 0}
          >
            {q.data.items.map((d) => (
              <tr key={d.id}>
                <td className="px-4 py-3">
                  {d.leadId ? (
                    <Link
                      to="/admin/leads/$id"
                      params={{ id: d.leadId }}
                      className="font-medium hover:text-bronze"
                    >
                      {d.subject || d.kind.replace(/_/g, " ")}
                    </Link>
                  ) : (
                    d.subject || d.kind.replace(/_/g, " ")
                  )}
                  {d.lastError && d.status !== "sent" && (
                    <span className="block max-w-md break-words text-xs text-destructive">
                      {d.lastError}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs">{d.recipient || d.channel}</td>
                <td className="px-4 py-3">
                  <Badge tone={deliveryTone(d.status)}>{DELIVERY_LABEL[d.status]}</Badge>
                </td>
                <td className="px-4 py-3 text-xs">{d.attempts}</td>
                <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                  {fmtDate(d.sentAt ?? d.createdAt, true)}
                </td>
                <td className="px-4 py-3 text-right">
                  {d.status !== "sent" && (
                    <Button
                      variant="secondary"
                      loading={retry.isPending && retry.variables === d.id}
                      onClick={() => retry.mutate(d.id)}
                    >
                      Send again
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </Table>
          <Pagination
            page={q.data.page}
            pageSize={q.data.pageSize}
            total={q.data.total}
            onPage={setPage}
          />
        </>
      )}
    </>
  );
}
