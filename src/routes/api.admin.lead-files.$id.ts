import { createFileRoute } from "@tanstack/react-router";
import { errorResponse, json, requireRequestActor } from "@/server/auth/request.server";
import { readLeadFile } from "@/server/modules/lead-files.service.server";

/** Download a customer's attachment. Staff only, and only for leads they may see. */
export const Route = createFileRoute("/api/admin/lead-files/$id")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        if (!/^[0-9a-f-]{36}$/.test(params.id)) return json(404, { error: "File not found." });
        try {
          const f = await readLeadFile(await requireRequestActor(request), params.id);
          return new Response(f.body as unknown as BodyInit, {
            headers: {
              "content-type": f.mimeType,
              // Always a download: customer files never render inside our origin.
              "content-disposition": `attachment; filename="${f.filename}"`,
              "cache-control": "private, no-store",
              "x-content-type-options": "nosniff",
              "content-security-policy": "default-src 'none'; sandbox",
            },
          });
        } catch (e) {
          return errorResponse(e, "lead_file.read_failed");
        }
      },
    },
  },
});
