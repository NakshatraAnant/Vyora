import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertTriangle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  adminAddLeadNote,
  adminClearDuplicate,
  adminDeleteLead,
  adminLead,
  adminLeadMeta,
  adminLogContact,
  adminRetryDelivery,
  adminUpdateConsultation,
  adminUpdateLead,
} from "@/functions/admin-ops";
import { briefRows } from "@/lib/brief";
import { decodeError } from "@/lib/client-errors";
import { whatsappUrl } from "@/lib/contact";
import { KIND_LABEL, MEETING_MODE_LABEL } from "@/lib/enquiry";
import { DELIVERY_LABEL, deliveryTone, ReplyDue } from "@/components/admin/lead-bits";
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
  opened: "Opened",
  contacted: "Contacted by",
  marked_spam: "Marked as spam",
  not_spam: "Marked as genuine",
  file_added: "File received",
  notification_resent: "Message sent again",
  consultation_requested: "Meeting requested",
  consultation_confirmed: "Meeting confirmed for",
  consultation_completed: "Meeting done",
  consultation_cancelled: "Meeting cancelled",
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
  const loaded = useRef<(typeof form & { id: string }) | null>(null);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!q.data) return;
    const l = q.data.lead;
    const fresh: typeof form = {
      statusId: l.statusId,
      priority: l.priority,
      score: l.score ?? "",
      assignedToId: l.assignedToId ?? "",
      nextFollowUpAt: toLocalInput(l.nextFollowUpAt),
      lostReason: l.lostReason,
    };
    // Adding a note or logging a call reloads the lead. Keep any field changed but not yet saved.
    const before = loaded.current;
    loaded.current = { ...fresh, id: l.id };
    setForm((f) => {
      if (before?.id !== l.id) return fresh;
      const out = { ...fresh };
      for (const k of Object.keys(fresh) as (keyof typeof fresh)[])
        if (f[k] !== before[k]) out[k] = f[k];
      return out;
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

  const contacted = useMutation({
    mutationFn: (channel: "call" | "whatsapp" | "email" | "meeting") =>
      adminLogContact({ data: { id, channel } }),
    onSuccess: async () => {
      toast.success("Contact recorded");
      await refresh();
    },
    onError: (e) => toast.error(decodeError(e).message),
  });
  const spam = useMutation({
    mutationFn: (isSpam: boolean) => adminUpdateLead({ data: { id, isSpam } }),
    onSuccess: refresh,
    onError: (e) => toast.error(decodeError(e).message),
  });
  const resend = useMutation({
    mutationFn: (did: string) => adminRetryDelivery({ data: { id: did } }),
    onSuccess: refresh,
    onError: (e) => toast.error(decodeError(e).message),
  });

  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorNote error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data) return null;
  const { lead: l, status, notes, activity, duplicateOf, laterDuplicates } = q.data;
  const target = meta.data?.statuses.find((s) => s.id === form.statusId);
  const needsReason = !!target && target.isClosed && !target.isWon;
  const writable = can("leads.write");
  const brief = briefRows(l.brief);
  const wa = l.phone
    ? whatsappUrl(
        l.phone,
        `Hello ${l.name.split(" ")[0]}, this is VYORA about your enquiry ${l.reference}.`,
      )
    : null;

  return (
    <>
      <PageHeader
        back={{ to: "/admin/leads", label: "All leads" }}
        title={l.name}
        description={
          <span className="font-mono text-xs">
            {l.reference}, {KIND_LABEL[l.kind].toLowerCase()}, received{" "}
            {fmtDate(l.submittedAt, true)}, source: {l.source}
            {l.sourceDetail ? ` (${l.sourceDetail})` : ""}
          </span>
        }
        actions={
          <Badge tone={status.isWon ? "won" : status.isClosed ? "lost" : "open"}>
            {status.label}
          </Badge>
        }
      />
      {l.isSpam && (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-sm border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="flex-1">
            This looked automated, so nobody was alerted and no reply was sent. If it is genuine,
            mark it so and contact them.
          </p>
          {writable && (
            <Button variant="secondary" loading={spam.isPending} onClick={() => spam.mutate(false)}>
              It's genuine
            </Button>
          )}
        </div>
      )}
      {writable && (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-sm border border-border bg-card p-4 text-sm">
          <div className="flex-1">
            {l.contactPreference ? (
              <>
                Prefers <strong className="font-medium">{l.contactPreference.toLowerCase()}</strong>
                .{" "}
              </>
            ) : null}
            {l.firstContactedAt
              ? `Last contact ${fmtDate(l.lastContactedAt, true)}.`
              : "Not contacted yet."}
            {!l.firstContactedAt && l.slaDueAt && !status.isClosed && <ReplyDue due={l.slaDueAt} />}
          </div>
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="text-sm underline">
              Open WhatsApp
            </a>
          )}
          <span className="text-muted-foreground">I contacted them by</span>
          {(["call", "whatsapp", "email", "meeting"] as const).map((c) => (
            <Button
              key={c}
              variant="secondary"
              loading={contacted.isPending && contacted.variables === c}
              onClick={() => contacted.mutate(c)}
            >
              {c}
            </Button>
          ))}
        </div>
      )}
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
          {brief.length > 0 && (
            <Card title="Design brief">
              <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
                {brief.map((r) => (
                  <div key={r.label}>
                    <dt className="text-xs text-muted-foreground">{r.label}</dt>
                    <dd className="mt-1 break-words">
                      {r.value.startsWith("/inspiration?") ? (
                        <a
                          href={r.value}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline"
                        >
                          Open their saved board
                        </a>
                      ) : (
                        r.value
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </Card>
          )}
          {q.data.consultations.map((m) => (
            <Meeting key={m.id} m={m} leadId={id} writable={writable} onDone={refresh} />
          ))}
          {q.data.files.length > 0 && (
            <Card title="Files from the customer">
              <ul className="divide-y divide-border text-sm">
                {q.data.files.map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-4 py-2.5">
                    <a href={`/api/admin/lead-files/${f.id}`} className="break-all underline">
                      {f.filename}
                    </a>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {f.sizeBytes < 1048576
                        ? `${Math.max(1, Math.round(f.sizeBytes / 1024))} KB`
                        : `${(f.sizeBytes / 1048576).toFixed(1)} MB`}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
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
          <Card
            title={`Fit: ${q.data.qualificationParts.reduce((n, x) => n + x.points, 0)} of 100`}
          >
            <ul className="space-y-2 text-sm">
              {q.data.qualificationParts.map((p) => (
                <li key={p.label} className="flex justify-between gap-4">
                  <span className={p.points ? "" : "text-muted-foreground"}>{p.label}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {p.points}/{p.max}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">
              Worked out from what the customer told us. Set the A, B or C score yourself.
            </p>
          </Card>
          {q.data.deliveries.length > 0 && (
            <Card title="Messages">
              <ul className="space-y-3 text-sm">
                {q.data.deliveries.map((d) => (
                  <li key={d.id}>
                    <div className="flex items-start justify-between gap-3">
                      <span className="break-words">{d.subject || d.kind.replace(/_/g, " ")}</span>
                      <Badge tone={deliveryTone(d.status)}>{DELIVERY_LABEL[d.status]}</Badge>
                    </div>
                    <p className="break-all text-xs text-muted-foreground">
                      {d.recipient || d.channel}, {fmtDate(d.sentAt ?? d.createdAt, true)}
                    </p>
                    {d.lastError && d.status !== "sent" && (
                      <p className="text-xs text-destructive">{d.lastError}</p>
                    )}
                    {d.status === "dead" && can("leads.read_all") && (
                      <button
                        type="button"
                        className="mt-1 text-xs underline"
                        onClick={() => resend.mutate(d.id)}
                      >
                        Send again
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          )}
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
                        {/^\d{4}-\d\d-\d\dT/.test(a.toValue) ? fmtDate(a.toValue, true) : a.toValue}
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
          {writable && !l.isSpam && (
            <Button
              variant="ghost"
              className="w-full"
              loading={spam.isPending}
              onClick={() => spam.mutate(true)}
            >
              Mark as spam
            </Button>
          )}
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

type MeetingRow = Awaited<ReturnType<typeof adminLead>>["consultations"][number];
const MEETING_STATUS = {
  requested: "Requested",
  confirmed: "Confirmed",
  completed: "Done",
  cancelled: "Cancelled",
} as const;

function Meeting({
  m,
  leadId,
  writable,
  onDone,
}: {
  m: MeetingRow;
  leadId: string;
  writable: boolean;
  onDone: () => Promise<unknown>;
}) {
  const [when, setWhen] = useState(
    m.scheduledFor
      ? toLocalInput(m.scheduledFor)
      : m.preferredDates[0]
        ? `${m.preferredDates[0]}T11:00`
        : "",
  );
  const save = useMutation({
    mutationFn: (status: MeetingRow["status"]) =>
      adminUpdateConsultation({
        data: { id: m.id, leadId, status, scheduledFor: fromLocalInput(when) },
      }),
    onSuccess: async () => {
      toast.success("Meeting updated");
      await onDone();
    },
    onError: (e) => toast.error(decodeError(e).message),
  });
  const open = m.status === "requested" || m.status === "confirmed";
  return (
    <Card
      title="Consultation"
      actions={
        <Badge
          tone={m.status === "confirmed" ? "active" : m.status === "requested" ? "open" : "low"}
        >
          {MEETING_STATUS[m.status]}
        </Badge>
      }
    >
      <p className="text-sm">
        {MEETING_MODE_LABEL[m.mode]}
        {m.location && `, ${m.location}`}. Suits them:{" "}
        {m.preferredDates.map((d) => fmtDate(`${d}T00:00:00+05:30`)).join(", ")}
        {m.timeWindow && `, ${m.timeWindow.toLowerCase()}`}.
      </p>
      {writable && open && (
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="text-xs text-muted-foreground">
            Agreed date and time
            <input
              type="datetime-local"
              className={`${inputCls} mt-1`}
              value={when}
              onChange={(e) => setWhen(e.target.value)}
            />
          </label>
          <Button
            loading={save.isPending && save.variables === "confirmed"}
            disabled={!when}
            onClick={() => save.mutate("confirmed")}
          >
            {m.status === "confirmed" ? "Change" : "Confirm"}
          </Button>
          {m.status === "confirmed" && (
            <Button variant="secondary" onClick={() => save.mutate("completed")}>
              Mark done
            </Button>
          )}
          <Button variant="ghost" onClick={() => save.mutate("cancelled")}>
            Cancel meeting
          </Button>
        </div>
      )}
      {writable && open && (
        <p className="mt-3 text-xs text-muted-foreground">
          Confirming here records the time for the team. Tell the customer yourself: nothing is sent
          to them automatically.
        </p>
      )}
    </Card>
  );
}
