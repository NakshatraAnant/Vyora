import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { adminDashboard } from "@/functions/admin-ops";
import { Badge, Card, ErrorNote, fmtDate, Loading, PageHeader } from "@/components/admin/ui";
import { useAdminUser } from "@/components/admin/session";

export const Route = createFileRoute("/admin/")({ component: Dashboard });

function Stat({
  label,
  value,
  to,
  search,
  hint,
}: {
  label: string;
  value: string | number;
  to?: string;
  search?: Record<string, unknown>;
  hint?: string;
}) {
  const body = (
    <div className="rounded-sm border border-border bg-card p-5 transition-colors hover:border-bronze">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-3 font-serif text-4xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
  return to ? (
    <Link to={to as "/admin"} search={(search ?? {}) as never}>
      {body}
    </Link>
  ) : (
    body
  );
}

function Dashboard() {
  const user = useAdminUser();
  const q = useQuery({ queryKey: ["admin", "dashboard"], queryFn: () => adminDashboard() });
  return (
    <>
      <PageHeader
        title={`Good to see you, ${user.name.split(" ")[0]}.`}
        description={`Signed in as ${user.roleName}.`}
      />
      {q.isLoading && <Loading />}
      {q.error && <ErrorNote error={q.error} onRetry={() => void q.refetch()} />}
      {q.data && (
        <div className="space-y-8">
          {q.data.leads && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Stat
                  label="Unread"
                  value={q.data.leads.unread}
                  to="/admin/leads"
                  search={{ unread: true }}
                />
                <Stat
                  label="Waiting too long for a reply"
                  value={q.data.leads.lateResponses}
                  to="/admin/leads"
                  search={{ late: true }}
                />
                <Stat label="New this week" value={q.data.leads.newThisWeek} to="/admin/leads" />
                <Stat
                  label="Open, unassigned"
                  value={q.data.leads.unassignedOpen}
                  to="/admin/leads"
                  search={{ assigned: "unassigned", open: true }}
                />
                <Stat
                  label="Overdue follow-ups"
                  value={q.data.leads.overdueFollowUps}
                  to="/admin/leads"
                  search={{ followUp: "overdue", open: true }}
                />
                <Stat
                  label="Possible duplicates"
                  value={q.data.leads.possibleDuplicates}
                  to="/admin/leads"
                  search={{ duplicates: true }}
                />
                <Stat
                  label="Suspected spam to check"
                  value={q.data.leads.spamToCheck}
                  to="/admin/leads"
                  search={{ spam: true, unread: true }}
                  hint="Kept, but nobody was alerted"
                />
                <Stat
                  label="Median first response"
                  value={
                    q.data.leads.medianFirstResponseHours === null
                      ? "—"
                      : `${q.data.leads.medianFirstResponseHours.toFixed(1)} h`
                  }
                  hint="SOP target: within 1 hour"
                />
              </div>
              <div className="grid gap-6 xl:grid-cols-3">
                <Card title="Pipeline" className="xl:col-span-1">
                  <ul className="space-y-2 text-sm">
                    {q.data.leads.byStatus.map((s) => {
                      const max = Math.max(1, ...q.data!.leads!.byStatus.map((x) => x.count));
                      return (
                        <li key={s.id}>
                          <div className="flex justify-between">
                            <span>{s.label}</span>
                            <span className="tabular-nums text-muted-foreground">{s.count}</span>
                          </div>
                          <div className="mt-1 h-1.5 rounded-full bg-muted">
                            <div
                              className="h-1.5 rounded-full bg-bronze"
                              style={{ width: `${(s.count / max) * 100}%` }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="mt-4 text-xs text-muted-foreground">
                    Win rate of closed leads:{" "}
                    {q.data.leads.winRate === null
                      ? "—"
                      : `${Math.round(q.data.leads.winRate * 100)}%`}
                    . Counts are enquiries, not revenue or bookings value.
                  </p>
                  {q.data.leads.byCity.length > 0 && (
                    <>
                      <h3 className="mt-6 border-t border-border pt-4 font-sans text-sm font-medium">
                        By city
                      </h3>
                      <ul className="mt-2 space-y-1 text-sm">
                        {q.data.leads.byCity.map((c) => (
                          <li key={c.city} className="flex justify-between">
                            <span>{c.city}</span>
                            <span className="tabular-nums text-muted-foreground">{c.count}</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </Card>
                <Card
                  title="Latest enquiries"
                  className="xl:col-span-2"
                  actions={
                    <Link to="/admin/leads" className="text-xs underline">
                      All leads
                    </Link>
                  }
                >
                  {q.data.recentLeads.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No enquiries yet.</p>
                  ) : (
                    <ul className="divide-y divide-border text-sm">
                      {q.data.recentLeads.map((l) => (
                        <li
                          key={l.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                        >
                          <Link
                            to="/admin/leads/$id"
                            params={{ id: l.id }}
                            className="font-medium hover:text-bronze"
                          >
                            {l.name}
                          </Link>
                          <span className="text-muted-foreground">
                            {l.projectType} · {l.city}
                          </span>
                          <Badge
                            tone={l.status.isWon ? "won" : l.status.isClosed ? "lost" : "open"}
                          >
                            {l.status.label}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {fmtDate(l.submittedAt, true)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </div>
            </>
          )}
          <div className="grid gap-6 xl:grid-cols-3">
            {q.data.content && (
              <Card title="Website content">
                <dl className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <dt className="text-muted-foreground">Published projects</dt>
                    <dd className="font-serif text-3xl">
                      {q.data.content.projects["published"] ?? 0}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Draft projects</dt>
                    <dd className="font-serif text-3xl">{q.data.content.projects["draft"] ?? 0}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Published articles</dt>
                    <dd className="font-serif text-3xl">
                      {q.data.content.articles["published"] ?? 0}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Draft articles</dt>
                    <dd className="font-serif text-3xl">{q.data.content.articles["draft"] ?? 0}</dd>
                  </div>
                </dl>
              </Card>
            )}
            {q.data.activity.length > 0 && (
              <Card
                title="Recent activity"
                className="xl:col-span-2"
                actions={
                  <Link to="/admin/audit" className="text-xs underline">
                    Audit log
                  </Link>
                }
              >
                <ul className="divide-y divide-border text-sm">
                  {q.data.activity.map((a) => (
                    <li key={a.id} className="flex flex-wrap justify-between gap-2 py-2">
                      <span>
                        <span className="text-muted-foreground">{a.action}</span> {a.summary}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {a.actorEmail ?? "system"} · {fmtDate(a.createdAt, true)}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        </div>
      )}
    </>
  );
}
