import {
  createFileRoute,
  Link,
  Outlet,
  redirect,
  useRouter,
  useRouterState,
} from "@tanstack/react-router";
import {
  BookOpen,
  Briefcase,
  FileText,
  Gem,
  Image as ImageIcon,
  MapPin,
  Mails,
  Inbox,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelsTopLeft,
  ScrollText,
  Shapes,
  ShieldCheck,
  Tags,
  Truck,
  Users,
  X,
} from "lucide-react";
import { useState, type ComponentType } from "react";
import { getAdminSession, logout } from "@/functions/auth";
import { hasPermission, type Permission } from "@/lib/permissions";
import { NotificationBell } from "@/components/admin/NotificationBell";
import { Logo } from "@/components/site/Header";

export const Route = createFileRoute("/admin")({
  beforeLoad: async ({ location }) => {
    const user = await getAdminSession();
    if (!user) throw redirect({ to: "/admin/login", search: { redirect: location.href } });
    // The server refuses every admin call until this is done, so go straight to where it is done.
    if (user.mustEnrolMfa && location.pathname !== "/admin/account")
      throw redirect({ to: "/admin/account" });
    return { user };
  },
  head: () => ({
    meta: [{ title: "Admin — VYORA" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: AdminLayout,
});

type NavItem = {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  perm: Permission[];
  exact?: boolean;
};
const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: "Overview",
    items: [
      {
        to: "/admin",
        label: "Dashboard",
        icon: LayoutDashboard,
        perm: ["dashboard.view"],
        exact: true,
      },
    ],
  },
  {
    section: "Sales",
    items: [
      {
        to: "/admin/leads",
        label: "Enquiries & leads",
        icon: Inbox,
        perm: ["leads.read_all", "leads.read_assigned"],
      },
      { to: "/admin/deliveries", label: "Message log", icon: Mails, perm: ["leads.read_all"] },
    ],
  },
  {
    section: "Website",
    items: [
      {
        to: "/admin/content",
        label: "Pages & settings",
        icon: PanelsTopLeft,
        perm: ["content.read"],
      },
      { to: "/admin/projects", label: "Portfolio", icon: Briefcase, perm: ["content.read"] },
      {
        to: "/admin/services",
        label: "Services & verticals",
        icon: Shapes,
        perm: ["content.read"],
      },
      { to: "/admin/landings", label: "City pages", icon: MapPin, perm: ["content.read"] },
      { to: "/admin/materials", label: "Materials", icon: Gem, perm: ["content.read"] },
      { to: "/admin/suppliers", label: "Suppliers", icon: Truck, perm: ["content.read"] },
      { to: "/admin/articles", label: "Insights", icon: BookOpen, perm: ["content.read"] },
      { to: "/admin/categories", label: "Categories", icon: Tags, perm: ["content.read"] },
      { to: "/admin/media", label: "Media library", icon: ImageIcon, perm: ["media.read"] },
    ],
  },
  {
    section: "Administration",
    items: [
      { to: "/admin/users", label: "Users", icon: Users, perm: ["users.read", "users.manage"] },
      {
        to: "/admin/roles",
        label: "Roles & permissions",
        icon: ShieldCheck,
        perm: ["users.read", "users.manage", "roles.manage"],
      },
      { to: "/admin/audit", label: "Audit log", icon: ScrollText, perm: ["audit.read"] },
      { to: "/admin/account", label: "My account", icon: KeyRound, perm: [] },
    ],
  },
];

function AdminLayout() {
  const { user } = Route.useRouteContext();
  const router = useRouter();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const can = (perms: Permission[]) =>
    perms.length === 0 || perms.some((p) => hasPermission(user.permissions, p));
  const signOut = async () => {
    await logout();
    await router.invalidate();
    await router.navigate({ to: "/admin/login" });
  };

  const nav = (
    <nav aria-label="Admin" className="space-y-6">
      {NAV.map((g) => {
        const items = g.items.filter((i) => can(i.perm));
        if (!items.length) return null;
        return (
          <div key={g.section}>
            <p className="mb-2 px-3 text-[0.62rem] font-medium uppercase tracking-[0.2em] text-warm-grey">
              {g.section}
            </p>
            <ul className="space-y-0.5">
              {items.map((i) => {
                const active = i.exact
                  ? pathname === i.to || pathname === `${i.to}/`
                  : pathname.startsWith(i.to);
                const Icon = i.icon;
                return (
                  <li key={i.to}>
                    <Link
                      to={i.to as "/admin"}
                      onClick={() => setOpen(false)}
                      className={`flex items-center gap-3 rounded-sm px-3 py-2 text-sm transition-colors ${active ? "bg-ivory/10 text-ivory" : "text-ivory/65 hover:bg-ivory/5 hover:text-ivory"}`}
                    >
                      <Icon className="h-4 w-4 shrink-0" /> {i.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-svh bg-background lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="hidden flex-col bg-ink px-3 py-6 text-ivory lg:sticky lg:top-0 lg:flex lg:h-svh">
        <div className="mb-8 px-3">
          <Logo className="text-xl" />
          <p className="mt-1 text-[0.62rem] uppercase tracking-[0.2em] text-warm-grey">Admin</p>
        </div>
        <div className="flex-1 overflow-y-auto">{nav}</div>
        <UserBox name={user.name} role={user.roleName} onSignOut={signOut} />
      </aside>
      <div className="flex items-center justify-between bg-ink px-4 py-3 text-ivory lg:hidden">
        <Logo className="text-lg" />
        <button
          type="button"
          aria-label="Open admin menu"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Admin menu"
          className="fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-ink p-4 text-ivory lg:hidden"
        >
          <div className="mb-6 flex items-center justify-between">
            <Logo className="text-lg" />
            <button type="button" aria-label="Close admin menu" onClick={() => setOpen(false)}>
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex-1">{nav}</div>
          <UserBox name={user.name} role={user.roleName} onSignOut={signOut} />
        </div>
      )}
      <main id="main" className="min-w-0 px-4 py-8 md:px-8 lg:px-10">
        {user.mustEnrolMfa ? (
          <p role="status" className="mb-6 border-l-2 border-bronze bg-card p-4 text-sm">
            Every team member needs two-step verification. Set it up below to continue.
          </p>
        ) : (
          <div className="mb-4 flex justify-end">
            <NotificationBell />
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}

function UserBox({ name, role, onSignOut }: { name: string; role: string; onSignOut: () => void }) {
  return (
    <div className="mt-6 border-t border-ivory/10 px-3 pt-4">
      <p className="text-sm">{name}</p>
      <p className="text-xs text-warm-grey">{role}</p>
      <div className="mt-3 flex gap-4 text-xs">
        <a
          href="/"
          target="_blank"
          rel="noopener"
          className="inline-flex items-center gap-1 text-ivory/70 hover:text-ivory"
        >
          <FileText className="h-3.5 w-3.5" /> View site
        </a>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-1 text-ivory/70 hover:text-ivory"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign out
        </button>
      </div>
    </div>
  );
}
