/**
 * Uniform error boundary for server functions and API routes.
 * AppErrors become a structured, client-safe error; everything else is logged
 * with a correlation id and surfaced as a generic message.
 */
import { setResponseStatus } from "@tanstack/react-start/server";
import { ZodError } from "zod";
import { AppError } from "./errors";
import { log } from "./logger.server";
import { encodeClientError } from "@/lib/client-errors";

export async function run<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    throw toClientError(e);
  }
}

export function toClientError(e: unknown): Error {
  if (e instanceof AppError) {
    trySetStatus(e.status);
    return new Error(
      encodeClientError({ code: e.code, message: e.message, fieldErrors: e.fieldErrors }),
    );
  }
  if (e instanceof ZodError) {
    trySetStatus(422);
    const fieldErrors: Record<string, string> = {};
    for (const i of e.issues) {
      const k = i.path.join(".") || "_";
      fieldErrors[k] ??= i.message;
    }
    return new Error(
      encodeClientError({
        code: "VALIDATION",
        message: "Please check the highlighted fields.",
        fieldErrors,
      }),
    );
  }
  // Redirects / notFound thrown by router helpers must pass through untouched.
  if (
    e &&
    typeof e === "object" &&
    ("isRedirect" in e || "isNotFound" in e || e instanceof Response)
  ) {
    return e as unknown as Error;
  }
  const ref = crypto.randomUUID().slice(0, 8);
  log.error("unhandled", { ref, error: e });
  trySetStatus(500);
  return new Error(
    encodeClientError({
      code: "INTERNAL",
      message: `Something went wrong on our side (ref ${ref}). Please try again.`,
    }),
  );
}

function trySetStatus(s: number) {
  try {
    setResponseStatus(s);
  } catch {
    /* outside a request */
  }
}
