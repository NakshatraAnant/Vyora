import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { adminMarkRead, adminNotifications } from "@/functions/admin-ops";
import { fmtDate } from "./ui";

/** In-app notifications: new leads, assignments and failed deliveries. Checks once a minute. */
export function NotificationBell() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const q = useQuery({
    queryKey: ["admin", "notifications"],
    queryFn: () => adminNotifications(),
    refetchInterval: 60_000,
  });
  const read = useMutation({
    mutationFn: (ids: string[] | "all") => adminMarkRead({ data: { ids } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "notifications"] }),
  });
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const unread = q.data?.unread ?? 0;
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-sm border border-input bg-card hover:border-foreground"
      >
        <Bell className="h-4 w-4" aria-hidden />
        {unread > 0 && (
          <span className="absolute -right-1.5 -top-1.5 min-w-5 rounded-full bg-bronze px-1 text-center text-[0.68rem] font-medium leading-5 text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] rounded-sm border border-border bg-card shadow-lg">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="font-sans text-sm font-medium">Notifications</h2>
            {unread > 0 && (
              <button
                type="button"
                className="text-xs underline"
                onClick={() => read.mutate("all")}
              >
                Mark all read
              </button>
            )}
          </div>
          <ul className="max-h-96 divide-y divide-border overflow-y-auto">
            {q.data?.items.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  className="block w-full px-4 py-3 text-left hover:bg-muted/50"
                  onClick={() => {
                    if (!n.read) read.mutate([n.id]);
                    setOpen(false);
                    if (n.leadId)
                      void navigate({ to: "/admin/leads/$id", params: { id: n.leadId } });
                  }}
                >
                  <span className={`block text-sm ${n.read ? "" : "font-medium"}`}>
                    {!n.read && (
                      <span className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-bronze align-middle">
                        <span className="sr-only">Unread</span>
                      </span>
                    )}
                    {n.title}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {n.body && `${n.body}, `}
                    {fmtDate(n.createdAt, true)}
                  </span>
                </button>
              </li>
            ))}
            {q.data?.items.length === 0 && (
              <li className="px-4 py-8 text-center text-sm text-muted-foreground">
                Nothing yet. New enquiries appear here.
              </li>
            )}
            {q.error && (
              <li className="px-4 py-6 text-sm text-destructive">
                Notifications could not be loaded.
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
