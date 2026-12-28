/**
 * Permission catalogue and default roles. Shared by server (enforcement) and
 * admin UI (hiding controls the user cannot use). The server is the authority:
 * every protected server function calls `requirePermission` regardless of the UI.
 */
export const PERMISSIONS = {
  "dashboard.view": "View the admin dashboard",
  "content.read": "View website content in the admin",
  "site.write": "Edit site settings, navigation, footer and page copy",
  "catalog.write": "Edit business verticals and services",
  "portfolio.write": "Create and edit portfolio projects",
  "materials.write": "Edit the materials library and suppliers",
  "insights.write": "Create and edit articles and authors",
  "content.publish": "Publish, unpublish and archive content",
  "media.read": "Browse the media library",
  "media.write": "Upload and edit media",
  "media.delete": "Delete unused media",
  "leads.read_all": "View all enquiries and leads",
  "leads.read_assigned": "View enquiries assigned to me",
  "leads.write": "Update leads, add notes and follow-ups",
  "leads.assign": "Assign leads to team members",
  "leads.export": "Export leads to a spreadsheet",
  "leads.delete": "Delete leads (soft delete)",
  "leads.configure": "Configure lead statuses",
  "users.read": "View team members",
  "users.manage": "Invite, edit, activate and deactivate users",
  "roles.manage": "Edit roles and their permissions",
  "audit.read": "View the audit log",
} as const;

export type Permission = keyof typeof PERMISSIONS;
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

export const PERMISSION_GROUPS: { label: string; permissions: Permission[] }[] = [
  { label: "General", permissions: ["dashboard.view", "content.read"] },
  {
    label: "Website content",
    permissions: [
      "site.write",
      "catalog.write",
      "portfolio.write",
      "materials.write",
      "insights.write",
      "content.publish",
    ],
  },
  { label: "Media", permissions: ["media.read", "media.write", "media.delete"] },
  {
    label: "Leads & enquiries",
    permissions: [
      "leads.read_all",
      "leads.read_assigned",
      "leads.write",
      "leads.assign",
      "leads.export",
      "leads.delete",
      "leads.configure",
    ],
  },
  {
    label: "Administration",
    permissions: ["users.read", "users.manage", "roles.manage", "audit.read"],
  },
];

const contentWrite: Permission[] = [
  "content.read",
  "site.write",
  "catalog.write",
  "portfolio.write",
  "materials.write",
  "insights.write",
  "content.publish",
  "media.read",
  "media.write",
  "media.delete",
];

export const DEFAULT_ROLES: {
  key: string;
  name: string;
  description: string;
  permissions: Permission[];
}[] = [
  {
    key: "super_admin",
    name: "Super Admin",
    description: "Full access, including roles and permissions. Keep to one or two people.",
    permissions: ALL_PERMISSIONS,
  },
  {
    key: "admin",
    name: "Administrator",
    description: "Runs the platform day to day: content, leads, users and settings.",
    permissions: ALL_PERMISSIONS.filter((p) => p !== "roles.manage"),
  },
  {
    key: "content_manager",
    name: "Marketing / Content Manager",
    description: "Manages website content, the portfolio, insights and media.",
    permissions: ["dashboard.view", ...contentWrite],
  },
  {
    key: "sales_manager",
    name: "Sales Manager",
    description: "Owns the enquiry pipeline: sees every lead, assigns and configures statuses.",
    permissions: [
      "dashboard.view",
      "content.read",
      "leads.read_all",
      "leads.write",
      "leads.assign",
      "leads.export",
      "leads.configure",
      "users.read",
    ],
  },
  {
    key: "sales_executive",
    name: "Sales Executive",
    description: "Works the leads assigned to them.",
    permissions: ["dashboard.view", "leads.read_assigned", "leads.write"],
  },
  {
    key: "project_manager",
    name: "Project Manager",
    description: "Maintains portfolio projects and the materials library; sees assigned leads.",
    permissions: [
      "dashboard.view",
      "content.read",
      "portfolio.write",
      "materials.write",
      "media.read",
      "media.write",
      "leads.read_assigned",
    ],
  },
  {
    key: "viewer",
    name: "Read-only User",
    description: "Can view website content in the admin. No access to personal data in leads.",
    permissions: ["dashboard.view", "content.read", "media.read"],
  },
];

export function hasPermission(perms: readonly string[] | undefined, p: Permission) {
  return !!perms?.includes(p);
}
