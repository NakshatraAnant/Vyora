# API reference

The application API is a set of TanStack Start **server functions** — typed RPC
endpoints called from routes and admin pages (`POST`/`GET /_serverFn/<id>`).
They are protected by the CSRF middleware in `src/start.ts` (cross-site calls get
`403`). Admin functions authenticate the session cookie and check permissions on
every call; unauthenticated calls get `401`, missing permissions `403`, invalid
input `422` with field errors.

Errors reach the client as `Error.message = "VYERR:" + JSON {code, message, fieldErrors?}`;
use `decodeError()` from `src/lib/client-errors.ts`.

## Public (`src/functions/public.ts`) — no auth

| Function                                               | Method | Input                                                                     | Returns                                                                                                        |
| ------------------------------------------------------ | ------ | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `getSiteShell`                                         | GET    | –                                                                         | navigation, contact, footer copy, SEO defaults, CTA, `siteUrl` (falls back to built-in copy if the DB is down) |
| `getHomeData`                                          | GET    | –                                                                         | homepage blocks, published launch verticals, 4 featured projects, 3 latest articles, 9 materials               |
| `getAboutData`                                         | GET    | –                                                                         | about page, philosophy, process blocks                                                                         |
| `getHomesPage` / `getAtelierPage` / `getWorkplacePage` | GET    | –                                                                         | vertical page copy                                                                                             |
| `getServicesData`                                      | GET    | –                                                                         | page copy + published services (launch & planned)                                                              |
| `getProjectsData`                                      | GET    | `{category?}`                                                             | categories + published project cards                                                                           |
| `getProjectDetail`                                     | GET    | `{slug}`                                                                  | project with gallery, next project — or `null`                                                                 |
| `getMaterialsData`                                     | GET    | –                                                                         | page copy + published materials                                                                                |
| `getInsightsData`                                      | GET    | `{category?}`                                                             | categories, all published articles, filtered list                                                              |
| `getArticleDetail`                                     | GET    | `{slug}`                                                                  | article (Markdown body), author, related — or `null`                                                           |
| `getContactData`                                       | GET    | –                                                                         | contact page copy, enquiry options, contact details                                                            |
| `getLegalPage`                                         | GET    | `{page: "page.privacy"\|"page.terms"}`                                    | Markdown body                                                                                                  |
| `submitEnquiry`                                        | POST   | enquiry fields + `consent`, honeypot `website`, `elapsedMs`, `sourcePath` | `{ok:true, reference}` or `{ok:false, message, fieldErrors}`                                                   |

| `getPhilosophyData`, `getProcessData`, `getFaqData` | GET | – | page copy |
| `getInspirationData`, `getToolData` | GET | – | boards; options and copy for the brief, budget, consultation and partner forms |
| `getEstimate` | POST | `{propertyType, finish, areaSqft}` | `{range, basis}`; `range` is `null` until rates are approved |
| `getLocations`, `getLocation` | GET | – / `{slug}` | published city pages |
| `getMaterialDetail` | GET | `{slug}` | material with related projects, or `null` |

`submitEnquiry` also takes `kind`, `submissionId` (a repeat returns the same reference), `brief`,
`consultation` and `contactPreference`, and returns a short-lived `uploadToken`.

## Auth (`src/functions/auth.ts`)

`login` returns a five-minute challenge instead of a session when two-step sign-in is on;
`verifyLoginCode` completes it. `startMfa`, `confirmMfa` and `disableMfa` manage it.

| Function                             | Notes                                                                                                                     |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `getAdminSession`                    | Current user (`id, email, name, roleKey, roleName, permissions`) or `null`                                                |
| `login({email,password})`            | Rate-limited per IP (20/15 min) and per email (10/15 min); account lock after 8 failures for 15 min; sets httpOnly cookie |
| `logout()`                           | Revokes the session server-side and clears the cookie                                                                     |
| `changePassword({current,password})` | Signs out all other sessions                                                                                              |
| `resetPassword({token,password})`    | Completes an admin-issued single-use reset link                                                                           |

## Admin — content (`src/functions/admin-content.ts`)

| Function(s)                                                                                     | Permission                                                                   |
| ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `adminListBlocks`, `adminGetBlock`                                                              | `content.read`                                                               |
| `adminSaveBlock`, `adminResetBlock`                                                             | `site.write`                                                                 |
| `adminVerticals`, `adminServices`, `adminService`                                               | `content.read`                                                               |
| `adminSaveVertical`, `adminSaveService`, `adminDeleteService`                                   | `catalog.write` (+ `content.publish` to change published state)              |
| `adminProjects` (paged, `q`, `status`), `adminProject`, `adminProjectOptionsFn`                 | `content.read`                                                               |
| `adminSaveProject`, `adminDeleteProject`                                                        | `portfolio.write` (+ `content.publish`)                                      |
| `adminTerms` / `adminSaveTerm`                                                                  | `content.read` / any content write permission                                |
| `adminMaterials`, `adminMaterial`, `adminSuppliers`                                             | `content.read`                                                               |
| `adminSaveMaterial`, `adminDeleteMaterial`, `adminSaveSupplier`                                 | `materials.write` (+ `content.publish`)                                      |
| `adminArticles` (paged), `adminArticle`, `adminArticleOptionsFn`, `adminAuthors`                | `content.read`                                                               |
| `adminSaveArticle`, `adminDeleteArticle`, `adminSaveAuthor`                                     | `insights.write` (+ `content.publish`)                                       |
| `adminMedia` (paged, `q`, `folder`), `adminMediaFolders`, `adminMediaUsage`, `adminMediaLookup` | `media.read`                                                                 |
| `adminUpdateMedia`                                                                              | `media.write`                                                                |
| `adminDeleteMedia`                                                                              | `media.delete` (blocked while referenced; built-in images cannot be deleted) |

## Admin — operations (`src/functions/admin-ops.ts`)

| Function(s)                                                                                                                                                 | Permission                                                                                 |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `adminLeads` — filters `q, statusId, priority, source, assigned (me/unassigned/uuid), followUp (overdue/today/upcoming), duplicates, open, sort`, paginated | `leads.read_all` or `leads.read_assigned` (row-level: assigned only)                       |
| `adminLead`, `adminLeadMeta`                                                                                                                                | same                                                                                       |
| `adminUpdateLead` (status, priority, score, follow-up, lost reason, assignee)                                                                               | `leads.write`; assignment also needs `leads.assign`; lost stages require a reason          |
| `adminAddLeadNote`, `adminClearDuplicate`, `adminCreateLead`                                                                                                | `leads.write`                                                                              |
| `adminDeleteLead`                                                                                                                                           | `leads.delete` (soft delete)                                                               |
| `adminSaveLeadStatus`                                                                                                                                       | `leads.configure`                                                                          |
| `adminUsers`, `adminRoles`                                                                                                                                  | `users.read` / `users.manage` / `roles.manage`                                             |
| `adminCreateUser`, `adminUpdateUser`, `adminIssueReset`                                                                                                     | `users.manage` (only Super Admins can grant/alter Super Admin; last Super Admin protected) |
| `adminSaveRole`, `adminDeleteRole`                                                                                                                          | `roles.manage`                                                                             |
| `adminAudit`, `adminAuditTypes`                                                                                                                             | `audit.read`                                                                               |
| `adminDashboard`                                                                                                                                            | `dashboard.view` (sections depend on other permissions)                                    |

| Added later                                                                                                      | Permission                             |
| ---------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| `adminLogContact`, `adminUpdateConsultation`                                                                     | `leads.write`                          |
| `adminExportLeads`                                                                                               | `leads.export`                         |
| `adminDeliveries`, `adminRetryDelivery`                                                                          | `leads.read_all`                       |
| `adminNotifications`, `adminMarkRead`                                                                            | any admin user; own notifications only |
| `adminResetMfa`                                                                                                  | `users.manage`                         |
| `adminLandings`, `adminLanding`, `adminPreviewProject`, `adminPreviewLanding`, `adminRevisions`, `adminRevision` | `content.read`                         |
| `adminSaveLanding`, `adminDeleteLanding`                                                                         | `site.write`                           |

## HTTP routes

| Route                       | Method                                   | Notes                                                                                                                                  |
| --------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `/api/admin/media`          | POST multipart (`file`, `alt`, `folder`) | Same-origin check, session + `media.write`, 60 uploads/hour/user, ≤ `MEDIA_MAX_BYTES`, JPEG/PNG/WebP verified by content. `201 {item}` |
| `/api/enquiry/files`        | POST multipart (`token`, `file`)         | Token from `submitEnquiry`; six files, 10 MB each, checked by content                                                                  |
| `/api/admin/lead-files/:id` | GET                                      | Session, and permission to see that lead; always downloaded, never shown inline                                                        |
| `/api/cron/tick`            | POST                                     | `Authorization: Bearer $CRON_SECRET`; retries, reminders, housekeeping                                                                 |
| `/media/:id`                | GET                                      | Serves uploads; `Cache-Control: immutable`, `nosniff`, restrictive CSP                                                                 |
| `/sitemap.xml`              | GET                                      | Static pages + published projects/articles                                                                                             |
| `/robots.txt`               | GET                                      | Disallows `/admin` and `/api/`; points to sitemap                                                                                      |
| `/api/health`               | GET                                      | `{status, database, ms}`; 503 when the DB is unreachable                                                                               |
