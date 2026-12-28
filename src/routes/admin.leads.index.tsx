import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertTriangle, Download, Plus, Settings2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  adminCreateLead,
  adminExportLeads,
  adminLeadMeta,
  adminLeads,
} from "@/functions/admin-ops";
import { decodeError } from "@/lib/client-errors";
import { ENQUIRY_KINDS, KIND_LABEL, type EnquiryKind } from "@/lib/enquiry";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  ErrorNote,
  fmtDate,
  inputCls,
  Loading,
  PageHeader,
  Pagination,
  SelectInput,
  Table,
  TextInput,
} from "@/components/admin/ui";
import { ReplyDue } from "@/components/admin/lead-bits";
import { useCan } from "@/components/admin/session";

type Search = {
  page?: number;
  q?: string;
  statusId?: string;
  priority?: "low" | "normal" | "high" | "urgent";
  assigned?: string;
  followUp?: "overdue" | "today" | "upcoming";
  duplicates?: boolean;
  open?: boolean;
  unread?: boolean;
  late?: boolean;
  spam?: boolean;
  kind?: EnquiryKind;
  city?: string;
  sort?: "newest" | "oldest" | "follow_up" | "qualification";
};
const FLAGS = ["duplicates", "open", "unread", "late", "spam"] as const;

export const Route = createFileRoute("/admin/leads/")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const out: Search = {};
    const str = (k: string) =>
      typeof s[k] === "string" && (s[k] as string).length < 120 ? (s[k] as string) : undefined;
    const page = Number(s["page"]);
    if (page > 1) out.page = Math.floor(page);
    for (const k of ["q", "statusId", "assigned", "city"] as const) {
      const v = str(k);
      if (v) out[k] = v;
    }
    const pr = str("priority");
    if (pr === "low" || pr === "normal" || pr === "high" || pr === "urgent") out.priority = pr;
    const fu = str("followUp");
    if (fu === "overdue" || fu === "today" || fu === "upcoming") out.followUp = fu;
    const so = str("sort");
    if (so === "oldest" || so === "follow_up" || so === "qualification") out.sort = so;
    const kind = ENQUIRY_KINDS.find((k) => k === s["kind"]);
    if (kind) out.kind = kind;
    for (const k of FLAGS) if (s[k] === true || s[k] === "true") out[k] = true;
    return out;
  },
  component: Leads,
});

function Leads() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/admin/leads/" });
  const can = useCan();
  const [creating, setCreating] = useState(false);
  const [qDraft, setQDraft] = useState(search.q ?? "");
  const meta = useQuery({ queryKey: ["admin", "lead-meta"], queryFn: () => adminLeadMeta() });
  const list = useQuery({
    queryKey: ["admin", "leads", search],
    queryFn: () =>
      adminLeads({
        data: {
          ...search,
          page: search.page ?? 1,
          pageSize: 25,
          tzOffsetMinutes: new Date().getTimezoneOffset(),
        },
      }),
    placeholderData: keepPreviousData,
  });
  const exportCsv = useMutation({
    mutationFn: () => {
      const { page: _page, ...filters } = search;
      return adminExportLeads({ data: filters });
    },
    onSuccess: ({ csv, count }) => {
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `vyora-leads-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      toast.success(`Exported ${count} ${count === 1 ? "lead" : "leads"}`);
    },
    onError: (e) => toast.error(decodeError(e).message),
  });
  const set = (patch: { [K in keyof Search]?: Search[K] | undefined }) =>
    navigate({
      search: (prev) => ({ ...prev, ...patch, page: patch.page ?? undefined }) as Search,
    });

  return (
    <>
      <PageHeader
        title="Enquiries & leads"
        description="Every website enquiry lands here. Respond to new leads within one hour (lead-qualification SOP)."
        actions={
          <>
            {can("leads.export") && (
              <Button
                variant="secondary"
                loading={exportCsv.isPending}
                onClick={() => exportCsv.mutate()}
              >
                <Download className="h-3.5 w-3.5" /> Export
              </Button>
            )}
            {can("leads.configure") && (
              <ButtonLink to="/admin/leads/settings" variant="secondary">
                <Settings2 className="h-3.5 w-3.5" /> Pipeline stages
              </ButtonLink>
            )}
            {can("leads.write") && (
              <Button onClick={() => setCreating(true)}>
                <Plus className="h-3.5 w-3.5" /> Log a lead
              </Button>
            )}
          </>
        }
      />
      {creating && <NewLead onClose={() => setCreating(false)} />}
      <form
        className="mb-4 grid gap-3 md:grid-cols-6"
        onSubmit={(e) => {
          e.preventDefault();
          set({ q: qDraft || undefined });
        }}
      >
        <input
          className={`${inputCls} md:col-span-2`}
          placeholder="Search name, email, phone, reference, city"
          value={qDraft}
          onChange={(e) => setQDraft(e.target.value)}
          aria-label="Search leads"
        />
        <select
          className={inputCls}
          aria-label="Status"
          value={search.statusId ?? ""}
          onChange={(e) => set({ statusId: e.target.value || undefined })}
        >
          <option value="">All statuses</option>
          {meta.data?.statuses.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        <select
          className={inputCls}
          aria-label="Priority"
          value={search.priority ?? ""}
          onChange={(e) => set({ priority: (e.target.value || undefined) as Search["priority"] })}
        >
          <option value="">Any priority</option>
          {["urgent", "high", "normal", "low"].map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <select
          className={inputCls}
          aria-label="Follow-up"
          value={search.followUp ?? ""}
          onChange={(e) => set({ followUp: (e.target.value || undefined) as Search["followUp"] })}
        >
          <option value="">Any follow-up</option>
          <option value="overdue">Overdue</option>
          <option value="today">Due today</option>
          <option value="upcoming">Upcoming</option>
        </select>
        <select
          className={inputCls}
          aria-label="Assignment"
          value={search.assigned ?? ""}
          onChange={(e) => set({ assigned: e.target.value || undefined })}
        >
          <option value="">Anyone</option>
          <option value="me">Assigned to me</option>
          {can("leads.read_all") && <option value="unassigned">Unassigned</option>}
          {meta.data?.assignees.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
      </form>
      <div className="mb-4 flex flex-wrap items-center gap-4 text-xs">
        {(
          [
            ["unread", "Unread"],
            ["late", "Waiting too long"],
            ["open", "Open only"],
            ["duplicates", "Possible duplicates"],
            ["spam", "Suspected spam"],
          ] as const
        ).map(([k, label]) => (
          <label key={k} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={!!search[k]}
              onChange={(e) => set({ [k]: e.target.checked || undefined })}
            />
            {label}
          </label>
        ))}
        <select
          aria-label="Type of enquiry"
          className="rounded-sm border border-input bg-background px-2 py-1"
          value={search.kind ?? ""}
          onChange={(e) => set({ kind: (e.target.value || undefined) as Search["kind"] })}
        >
          <option value="">Every type</option>
          {ENQUIRY_KINDS.map((k) => (
            <option key={k} value={k}>
              {KIND_LABEL[k]}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2">
          Sort
          <select
            className="rounded-sm border border-input bg-background px-2 py-1"
            value={search.sort ?? "newest"}
            onChange={(e) =>
              set({
                sort: e.target.value === "newest" ? undefined : (e.target.value as Search["sort"]),
              })
            }
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="follow_up">Next follow-up</option>
            <option value="qualification">Best qualified</option>
          </select>
        </label>
        {Object.keys(search).some((k) => k !== "page" && k !== "sort") && (
          <button
            type="button"
            className="underline"
            onClick={() => {
              setQDraft("");
              void navigate({ search: {} });
            }}
          >
            Clear filters
          </button>
        )}
      </div>
      {list.isLoading && <Loading />}
      {list.error && <ErrorNote error={list.error} onRetry={() => void list.refetch()} />}
      {list.data && (
        <>
          <Table
            head={[
              "Reference",
              "Name",
              "Project",
              "Budget",
              "Fit",
              "Status",
              "Priority",
              "Assignee",
              "Follow-up",
              "Last contact",
              "Received",
            ]}
            empty={list.data.items.length === 0}
          >
            {list.data.items.map((l) => {
              const overdue =
                l.nextFollowUpAt && new Date(l.nextFollowUpAt) < new Date() && !l.status.isClosed;
              return (
                <tr key={l.id} className="hover:bg-muted/40">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">
                    <Link to="/admin/leads/$id" params={{ id: l.id }} className="hover:text-bronze">
                      {l.reference}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      to="/admin/leads/$id"
                      params={{ id: l.id }}
                      className={`hover:text-bronze ${l.unread ? "font-semibold" : ""}`}
                    >
                      {l.unread && (
                        <span className="mr-2 inline-block h-2 w-2 rounded-full bg-bronze">
                          <span className="sr-only">Unread</span>
                        </span>
                      )}
                      {l.name}
                    </Link>
                    {l.possibleDuplicate && (
                      <span title="Possible duplicate" className="ml-2 inline-flex text-amber-700">
                        <AlertTriangle className="h-3.5 w-3.5" />
                      </span>
                    )}
                    <div className="text-xs text-muted-foreground">{l.city}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {l.projectType || "—"}
                    {l.kind !== "enquiry" && (
                      <span className="block text-muted-foreground">{KIND_LABEL[l.kind]}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs">{l.budget || "—"}</td>
                  <td className="px-4 py-3 text-xs tabular-nums">
                    {l.qualification || "—"}
                    {l.score && <span className="ml-1 font-medium">{l.score}</span>}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={l.status.isWon ? "won" : l.status.isClosed ? "lost" : "open"}>
                      {l.status.label}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={l.priority}>{l.priority}</Badge>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {l.assignee?.name ?? <span className="text-muted-foreground">Unassigned</span>}
                  </td>
                  <td
                    className={`whitespace-nowrap px-4 py-3 text-xs ${overdue ? "font-medium text-destructive" : ""}`}
                  >
                    {fmtDate(l.nextFollowUpAt, true)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                    {fmtDate(l.lastContactedAt)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                    {fmtDate(l.submittedAt, true)}
                    {l.slaDueAt && <ReplyDue due={l.slaDueAt} />}
                  </td>
                </tr>
              );
            })}
          </Table>
          <Pagination
            page={list.data.page}
            pageSize={list.data.pageSize}
            total={list.data.total}
            onPage={(p) => set({ page: p })}
          />
        </>
      )}
    </>
  );
}

const SOURCES = [
  "referral",
  "partner",
  "developer",
  "event",
  "social",
  "phone",
  "walk_in",
  "website",
  "other",
] as const;

function NewLead({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [f, setF] = useState({
    name: "",
    email: "",
    phone: "",
    city: "",
    projectType: "",
    budget: "",
    description: "",
    source: "phone" as (typeof SOURCES)[number],
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const m = useMutation({
    mutationFn: () => adminCreateLead({ data: f }),
    onSuccess: async (r) => {
      toast.success(`Lead ${r.reference} created`);
      await qc.invalidateQueries({ queryKey: ["admin", "leads"] });
      void navigate({ to: "/admin/leads/$id", params: { id: r.id } });
    },
    onError: (e) => {
      const d = decodeError(e);
      setErrors(d.fieldErrors ?? {});
      toast.error(d.message);
    },
  });
  const s = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Card title="Log a lead (phone, referral, walk-in…)" className="mb-6">
      <div className="grid gap-4 md:grid-cols-3">
        <TextInput
          label="Name"
          required
          value={f.name}
          onChange={s("name")}
          error={errors["name"]}
        />
        <TextInput
          label="Email"
          type="email"
          value={f.email}
          onChange={s("email")}
          error={errors["email"]}
        />
        <TextInput label="Phone" value={f.phone} onChange={s("phone")} error={errors["phone"]} />
        <TextInput
          label="City"
          required
          value={f.city}
          onChange={s("city")}
          error={errors["city"]}
        />
        <TextInput label="Project type" value={f.projectType} onChange={s("projectType")} />
        <TextInput label="Budget" value={f.budget} onChange={s("budget")} />
        <SelectInput
          label="Source"
          value={f.source}
          onChange={(v) => setF((x) => ({ ...x, source: v }))}
          options={SOURCES.map((x) => ({ value: x, label: x.replace("_", " ") }))}
        />
        <div className="md:col-span-2">
          <TextInput
            label="Notes from the conversation"
            multiline
            rows={3}
            value={f.description}
            onChange={s("description")}
          />
        </div>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button loading={m.isPending} onClick={() => m.mutate()}>
          Create lead
        </Button>
      </div>
    </Card>
  );
}
