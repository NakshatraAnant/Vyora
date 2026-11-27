<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## VYORA architecture
- Full-stack on TanStack Start: public site + admin panel (/admin) + PostgreSQL. See docs/ARCHITECTURE.md.
- Self-managed Postgres via Drizzle; schema in src/server/db/schema.ts, migrations in db/migrations (generate with `npm run db:generate`, never hand-edit production tables). Not Lovable Cloud — do not add drizzle/ or supabase/migrations/.
- Server-only code lives in src/server/** and *.server.ts; the API is server functions in src/functions/*. Every admin function uses `guarded([...permissions], schema, input, fn)`.
- Public content comes from the database: records (projects, services, materials, articles) and content blocks (src/content/blocks.ts — field specs + original copy as defaults). src/data/site.ts is seed data only.
- Images: bundled assets keep `img.<key>` in src/assets/images.ts; content refers to images as "<key>" or "media:<uuid>" (resolve with imageSrc in src/lib/media.ts).
- Enquiry validation is shared in src/lib/enquiry.ts; intake, duplicates and pipeline logic in src/server/modules/leads.service.server.ts.
- Never present concept projects or planned capabilities as real/operating; never call VYORA an architect (docs/COMPLIANCE.md).
- Project/article filters stay in the URL `?category=` search param; animations use framer-motion with MotionConfig reducedMotion="user".
- Quality gate before pushing: `npm run check`.
