import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertTriangle } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  adminAddLeadNote,
  adminClearDuplicate,
  adminDeleteLead,
  adminLead,
  adminLeadMeta,
  adminUpdateLead,
} from "@/functions/admin-ops";
import { decodeError } from "@/lib/client-errors";
import {
  Badge,
  Button,
  Card,
  ErrorNote,
  fmtDate,
  fromLocalInput,
  inputCls,
  Loading,
  PageHeader,
  toLocalInput,
} from "@/components/admin/ui";
import { useCan } from "@/components/admin/session";

export const Route = createFileRoute("/admin/leads/$id")({ component: LeadDetail });

const ACTIVITY: Record<string, string> = {
  created: "Lead created",
  status_changed: "Status changed",
  priority_changed: "Priority changed",
  score_changed: "Qualification score changed",
  follow_up_set: "Follow-up set",
  assigned: "Assigned",
  note_added: "Note added",
  duplicate_flagged: "Flagged as a possible duplicate of",
  duplicate_cleared: "Duplicate flag cleared",
};

function LeadDetail() {
  const { id } = Route.useParams();
  const can = useCan();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const q = useQuery({
    queryKey: ["admin", "lead", id],
    queryFn: () => adminLead({ data: { id } }),
  });
  const meta = useQuery({ queryKey: ["admin", "lead-meta"], queryFn: () => adminLeadMeta() });
  const [form, setForm] = useState({
    statusId: "",
    priority: "normal",
    score: "",
    assignedToId: "",
    nextFollowUpAt: "",
    lostReason: "",
  });
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!q.data) return;
    const l = q.data.lead;
    setForm({
      statusId: l.statusId,
      priority: l.priority,
      score: l.score ?? "",
      assignedToId: l.assignedToId ?? "",
      nextFollowUpAt: toLocalInput(l.nextFollowUpAt),
      lostReason: l.lostReason,
    });
  }, [q.data]);

  const refresh = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["admin", "lead", id] }),
      qc.invalidateQueries({ queryKey: ["admin", "leads"] }),
      qc.invalidateQueries({ queryKey: ["admin", "dashboard"] }),
    ]);
  const save = useMutation({
    mutationFn: () => {
      const l = q.data!.lead;
      return adminUpdateLead({
        data: {
          id,
          ...(form.statusId !== l.statusId ? { statusId: form.statusId } : {}),
          priority: form.priority as "normal",
          score: (form.score || null) as "A" | null,
          ...(can("leads.assign") ? { assignedToId: form.assignedToId || null } : {}),
          nextFollowUpAt: fromLocalInput(form.nextFollowUpAt),
          lostReason: form.lostReason,
        },
      });
    },
    onSuccess: async (r) => {
      setErrors({});
      toast.success(r.changed ? "Lead updated" : "No changes to save");
      await refresh();
    },
    onError: (e) => {
      const d = decodeError(e);
      setErrors(d.fieldErrors ?? {});
      toast.error(d.message);
    },
  });
  const addNote = useMutation({
    mutationFn: () => adminAddLeadNote({ data: { leadId: id, body: note } }),
    onSuccess: async () => {
      setNote("");
      toast.success("Note added");
      await refresh();
    },
    onError: (e) => toast.error(decodeError(e).message),
  });
  const clearDup = useMutation({
    mutationFn: () => adminClearDuplicate({ data: { id } }),
    onSuccess: refresh,
    onError: (e) => toast.error(decodeError(e).message),
  });
  const del = useMutation({
    mutationFn: () => adminDeleteLead({ data: { id } }),
    onSuccess: async () => {
      toast.success("Lead deleted");
      await qc.invalidateQueries({ queryKey: ["admin", "leads"] });
      void navigate({ to: "/admin/leads" });
    },
    onError: (e) => toast.error(decodeError(e).message),
  });

  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorNote error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data) return null;
  const { lead: l, status, notes, activity, duplicateOf, laterDuplicates } = q.data;
  const target = meta.data?.statuses.find((s) => s.id === form.statusId);
  const needsReason = !!target && target.isClosed && !target.isWon;
  const writable = can("leads.write");

  return (
    <>
      <PageHeader
        back={{ to: "/admin/leads", label: "All leads" }}
        title={l.name}
        description={
          <span className="font-mono text-xs">
            {l.reference} · received {fmtDate(l.submittedAt, true)} · source: {l.source}
            {l.sourceDetail ? ` (${l.sourceDetail})` : ""}
          </span>
        }
        actions={
          <Badge tone={status.isWon ? "won" : status.isClosed ? "lost" : "open"}>
            {status.label}
          </Badge>
        }
      />
      {(duplicateOf || laterDuplicates.length > 0) && (
        <div className="mb-6 flex flex-wrap items-start gap-3 rounded-sm border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="flex-1">
            {duplicateOf && (
              <p>
                Possible duplicate of{" "}
                <Link to="/admin/leads/$id" params={{ id: duplicateOf.id }} className="underline">
                  {duplicateOf.reference} — {duplicateOf.name}
                </Link>{" "}
                (same email or phone). Records are never merged automatically; check whether this is
                the same person.
              </p>
            )}
            {laterDuplicates.length > 0 && (
              <p>
                Later enquiries with the same email or phone:{" "}
                {laterDuplicates.map((d, i) => (
                  <span key={d.id}>
                    {i > 0 && ", "}
                    <Link to="/admin/leads/$id" params={{ id: d.id }} className="underline">
                      {d.reference}
                    </Link>
                  </span>
                ))}
              </p>
            )}
          </div>
          {duplicateOf && writable && (
            <Button
              variant="secondary"
              loading={clearDup.isPending}
              onClick={() => clearDup.mutate()}
            >
              Not a duplicate
            </Button>
          )}
        </div>
      )}
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="Enquiry">
            <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
              {[
                [
                  "Email",
                  l.email ? (
                    <a href={`mailto:${l.email}`} className="underline">
                      {l.email}
                    </a>
                  ) : (
                    "—"
                  ),
                ],
                [
                  "Phone",
                  l.phone ? (
                    <a href={`tel:${l.phone.replace(/[^\d+]/g, "")}`} className="underline">
                      {l.phone}
                    </a>
                  ) : (
                    "—"
                  ),
                ],
                ["City", l.city],
                ["Project type", l.projectType || "—"],
                ["Property type", l.propertyType || "—"],
                ["Approx. area", l.areaSqft ? `${l.areaSqft.toLocaleString("en-IN")} sq ft` : "—"],
                ["Budget", l.budget || "—"],
                ["Timeline", l.timeline || "—"],
                ["First contacted", fmtDate(l.firstContactedAt, true)],
                ["Consent recorded", fmtDate(l.consentAt, true)],
              ].map(([k, v]) => (
                <div key={k as string}>
                  <dt className="text-xs uppercase tracking-[0.12em] text-muted-foreground">{k}</dt>
                  <dd className="mt-1">{v}</dd>
                </div>
              ))}
            </dl>
            {l.description && (
              <div className="mt-5 border-t border-border pt-4">
                <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">
                  Project description
                </p>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{l.description}</p>
              </div>
            )}
          </Card>
          <Card title="Notes">
            {writable && (
              <div className="mb-5">
                <textarea
                  className={`${inputCls} resize-y`}
                  rows={3}
                  placeholder="Call summary, next steps, site visit details…"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={5000}
                  aria-label="New note"
                />
                <div className="mt-2 flex justify-end">
                  <Button
                    loading={addNote.isPending}
                    disabled={!note.trim()}
                    onClick={() => addNote.mutate()}
                  >
                    Add note
                  </Button>
                </div>
              </div>
            )}
            {notes.length === 0 ? (
              <p className="text-sm text-muted-foreground">No notes yet.</p>
            ) : (
              <ul className="space-y-4">
                {notes.map((n) => (
                  <li key={n.id} className="border-l-2 border-bronze/50 pl-4">
                    <p className="whitespace-pre-line text-sm">{n.body}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {n.author ?? "Former user"} · {fmtDate(n.createdAt, true)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="Pipeline">
            <div className="space-y-4">
              <label className="block text-xs uppercase tracking-[0.12em] text-muted-foreground">
                Status
                <select
                  className={`${inputCls} mt-1`}
                  value={form.statusId}
                  disabled={!writable}
                  onChange={(e) => setForm((f) => ({ ...f, statusId: e.target.value }))}
                >
                  {meta.data?.statuses
                    .filter((s) => s.isActive || s.id === l.statusId)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                </select>
              </label>
              {(needsReason || form.lostReason) && (
                <label className="block text-xs uppercase tracking-[0.12em] text-muted-foreground">
                  Lost reason{needsReason && <span className="text-bronze"> *</span>}
                  <select
                    className={`${inputCls} mt-1`}
                    value={form.lostReason}
                    disabled={!writable}
                    onChange={(e) => setForm((f) => ({ ...f, lostReason: e.target.value }))}
                  >
                    <option value="">Choose a reason…</option>
                    {meta.data?.lostReasons.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  {errors["lostReason"] && (
                    <span
                      role="alert"
                      className="mt-1 block normal-case tracking-normal text-destructive"
                    >
                      {errors["lostReason"]}
                    </span>
                  )}
                </label>
              )}
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs uppercase tracking-[0.12em] text-muted-foreground">
                  Priority
                  <select
                    className={`${inputCls} mt-1`}
                    value={form.priority}
                    disabled={!writable}
                    onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
                  >
                    {["urgent", "high", "normal", "low"].map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs uppercase tracking-[0.12em] text-muted-foreground">
                  Score
                  <select
                    className={`${inputCls} mt-1`}
                    value={form.score}
                    disabled={!writable}
                    onChange={(e) => setForm((f) => ({ ...f, score: e.target.value }))}
                  >
                    <option value="">Unscored</option>
                    <option value="A">A — strong fit</option>
                    <option value="B">B — possible</option>
                    <option value="C">C — weak fit</option>
                  </select>
                </label>
              </div>
              <label className="block text-xs uppercase tracking-[0.12em] text-muted-foreground">
                Next follow-up
                <input
                  type="datetime-local"
                  className={`${inputCls} mt-1`}
                  value={form.nextFollowUpAt}
                  disabled={!writable}
                  onChange={(e) => setForm((f) => ({ ...f, nextFollowUpAt: e.target.value }))}
                />
              </label>
              <label className="block text-xs uppercase tracking-[0.12em] text-muted-foreground">
                Assigned to
                <select
                  className={`${inputCls} mt-1`}
                  value={form.assignedToId}
                  disabled={!can("leads.assign")}
                  onChange={(e) => setForm((f) => ({ ...f, assignedToId: e.target.value }))}
                >
                  <option value="">Unassigned</option>
                  {q.data.assignee &&
                    !meta.data?.assignees.some((a) => a.id === q.data.assignee!.id) && (
                      <option value={q.data.assignee.id}>{q.data.assignee.name}</option>
                    )}
                  {meta.data?.assignees.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </label>
              {writable && (
                <Button className="w-full" loading={save.isPending} onClick={() => save.mutate()}>
                  Save changes
                </Button>
              )}
            </div>
          </Card>
          <Card title="Activity">
            <ol className="space-y-3 text-sm">
              {activity.map((a) => (
                <li key={a.id}>
                  <p>
                    {ACTIVITY[a.type] ?? a.type}
                    {a.toValue ? (
                      <>
                        {" "}
                        <span className="text-muted-foreground">→</span>{" "}
                        {a.type === "follow_up_set" ? fmtDate(a.toValue, true) : a.toValue}
                      </>
                    ) : null}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {a.actor ?? "System"} · {fmtDate(a.createdAt, true)}
                  </p>
                </li>
              ))}
            </ol>
          </Card>
          {can("leads.delete") && (
            <Button
              variant="danger"
              className="w-full"
              loading={del.isPending}
              onClick={() => {
                if (
                  window.confirm(`Delete lead ${l.reference}? It will be removed from all lists.`)
                )
                  del.mutate();
              }}
            >
              Delete lead
            </Button>
          )}
        </div>
      </div>
    </>
  );
}
