import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { adminAudit, adminAuditTypes } from "@/functions/admin-ops";
import {
  ErrorNote,
  fmtDate,
  inputCls,
  Loading,
  PageHeader,
  Pagination,
  Table,
} from "@/components/admin/ui";

export const Route = createFileRoute("/admin/audit")({ component: Audit });

function Audit() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [entityType, setEntityType] = useState("");
  const types = useQuery({ queryKey: ["admin", "audit-types"], queryFn: () => adminAuditTypes() });
  const list = useQuery({
    queryKey: ["admin", "audit", { page, q, entityType }],
    queryFn: () =>
      adminAudit({
        data: { page, pageSize: 50, ...(q ? { q } : {}), ...(entityType ? { entityType } : {}) },
      }),
    placeholderData: keepPreviousData,
  });
  return (
    <>
      <PageHeader
        title="Audit log"
        description="Append-only record of administrative actions: sign-ins, content changes, publishing, lead updates, user and role changes."
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <input
          className={`${inputCls} max-w-xs`}
          placeholder="Search action, summary or user"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          aria-label="Search audit log"
        />
        <select
          className={`${inputCls} max-w-[14rem]`}
          value={entityType}
          onChange={(e) => {
            setEntityType(e.target.value);
            setPage(1);
          }}
          aria-label="Record type"
        >
          <option value="">All record types</option>
          {types.data?.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>
      {list.isLoading && <Loading />}
      {list.error && <ErrorNote error={list.error} />}
      {list.data && (
        <>
          <Table
            head={["When", "Who", "Action", "Record", "Summary"]}
            empty={list.data.items.length === 0}
          >
            {list.data.items.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap px-4 py-2.5 text-xs text-muted-foreground">
                  {fmtDate(r.createdAt, true)}
                </td>
                <td className="px-4 py-2.5 text-xs">{r.actorEmail ?? "system / visitor"}</td>
                <td className="px-4 py-2.5 font-mono text-xs">{r.action}</td>
                <td className="px-4 py-2.5 text-xs">{r.entityType}</td>
                <td className="px-4 py-2.5 text-xs">{r.summary}</td>
              </tr>
            ))}
          </Table>
          <Pagination page={page} pageSize={50} total={list.data.total} onPage={setPage} />
        </>
      )}
    </>
  );
}
