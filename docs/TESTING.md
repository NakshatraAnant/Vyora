# Testing & quality report

## How to run

```bash
npm run typecheck        # tsc --noEmit
npm run lint             # eslint (prettier rules included)
npm test                 # vitest: unit + integration (in-process Postgres via PGlite)
npm run build            # production build
npm run test:e2e         # HTTP smoke tests; needs a running server (BASE_URL, default :8080)
npm run test:site        # every page, three sizes, in Chrome (BASE, default :8080)
npm run test:journeys    # visitor forms and interactions in Chrome
npm run test:journeys:admin   # staff journey; throwaway account, see the file header
```

Integration tests create a fresh in-memory PostgreSQL per file, apply the real
migrations and the real seed — no external services, no real customer data.

Latest results: [REPORT.md, section I](REPORT.md). The browser scripts send synthetic enquiries, so
they refuse to run against anything but this machine unless told otherwise.

The embedded local database handles one session at a time. Testing parallel requests on the
Cloudflare build needs a real PostgreSQL.

## Earlier results (28 Nov 2026, local Windows 11, Node 24)

| Gate                    | Result                                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Type check              | Pass (0 errors)                                                                                                                            |
| Lint                    | Pass (0 errors; 15 `react-refresh/only-export-components` warnings — same pattern as the existing shadcn UI kit)                           |
| Unit + integration      | **81 / 81 pass** (6 files)                                                                                                                 |
| HTTP smoke (dev server) | **23 / 23 pass**                                                                                                                           |
| Production build        | Pass; client bundle checked for server code (no DB driver, hashing or secrets)                                                             |
| `bun audit`             | 1 moderate: esbuild ≤0.24.2 dev-server advisory (GHSA-67mh-4wv8-2f99) via dev tooling (vite/drizzle-kit/tsx); not in the production bundle |

## Coverage of the required workflows

| #     | Workflow                                          | How verified                                                                                                                                                                     |
| ----- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1–2   | Homepage and all major pages render               | HTTP smoke (15 public URLs, SSR, canonical tags); browser check; routing tests (37 paths)                                                                                        |
| 3–4   | Visitor submits an enquiry; it is stored          | Browser: 4-step form → reference VY-2026-00001; integration tests (valid, invalid, spam, duplicate, rate limit)                                                                  |
| 5     | Administrator logs in                             | Browser (wrong password rejected, then success); auth tests (lockout, sessions, revocation, deactivation, reset)                                                                 |
| 6–8   | View enquiry, update status, add note & follow-up | Browser: status → Contacted, priority, score, follow-up, note; activity history recorded; integration tests                                                                      |
| 9–11  | Create & publish project → appears publicly       | Browser: "Sandstone Pavilion" created, published, visible on /projects, category filter and sitemap with Concept tag; integration test incl. draft hidden & PM cannot publish    |
| 12–13 | Create article → appears in Insights              | Browser: published article renders Markdown; injected `<script>` shown as text, not executed; scheduling test                                                                    |
| 14–15 | Update service → appears publicly                 | Browser edit of "Renovation & Refurbishment" visible on /what-we-do; integration test                                                                                            |
| 16    | Unauthorised users blocked                        | Anonymous server-function call → 401; cross-site → 403; upload endpoint 403/401; role tests (sales exec row-level, viewer no PII, PM no publish, admin cannot grant Super Admin) |
| 17    | Invalid data rejected safely                      | Zod validation tests, field errors, unsafe block values (javascript: links, external image URLs), disguised SVG upload rejected                                                  |
| 18    | Existing interactions still work                  | Browser: animations, enquiry steps, filters; no console errors; no horizontal overflow at 375 px on public and admin pages                                                       |

## Not verified

See [REPORT.md, section I](REPORT.md).
