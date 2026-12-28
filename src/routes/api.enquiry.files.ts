import { createFileRoute } from "@tanstack/react-router";
import {
  errorResponse,
  isSameOrigin,
  json,
  readForm,
  requestIpHash,
} from "@/server/auth/request.server";
import { AppError } from "@/server/lib/errors";
import { enforceRateLimit } from "@/server/lib/rate-limit.server";
import { attachLeadFile, MAX_LEAD_FILE_BYTES } from "@/server/modules/lead-files.service.server";

/** Attach one file to an enquiry that was just sent, using the short-lived token it returned. */
export const Route = createFileRoute("/api/enquiry/files")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!isSameOrigin(request)) return json(403, { error: "Cross-site request blocked." });
        try {
          await enforceRateLimit(
            `lead-files:${(await requestIpHash(request)) ?? "unknown"}`,
            30,
            3600,
          );
          if (Number(request.headers.get("content-length") ?? 0) > MAX_LEAD_FILE_BYTES + 64 * 1024)
            throw new AppError("VALIDATION", "Files must be 10 MB or smaller.");
          const form = await readForm(request);
          const file = form.get("file");
          if (!(file instanceof File)) throw new AppError("VALIDATION", "Choose a file.");
          return json(
            201,
            await attachLeadFile(String(form.get("token") ?? ""), {
              name: file.name,
              bytes: new Uint8Array(await file.arrayBuffer()),
            }),
          );
        } catch (e) {
          return errorResponse(e, "lead_file.upload_failed");
        }
      },
    },
  },
});
