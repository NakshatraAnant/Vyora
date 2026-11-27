/**
 * Errors cross the server-function boundary as a prefixed JSON message so the
 * client can show the safe message and per-field errors regardless of transport.
 */
export type ClientError = {
  code: string;
  message: string;
  fieldErrors?: Record<string, string> | undefined;
};

const PREFIX = "VYERR:";

export function encodeClientError(e: ClientError): string {
  return PREFIX + JSON.stringify(e);
}

export function decodeError(e: unknown): ClientError {
  const msg = e instanceof Error ? e.message : typeof e === "string" ? e : "";
  if (msg.startsWith(PREFIX)) {
    try {
      return JSON.parse(msg.slice(PREFIX.length)) as ClientError;
    } catch {
      /* fall through */
    }
  }
  if (msg && /fetch|network/i.test(msg))
    return {
      code: "NETWORK",
      message: "We couldn't reach the server. Check your connection and try again.",
    };
  return { code: "UNKNOWN", message: "Something went wrong. Please try again." };
}

export const errorMessage = (e: unknown) => decodeError(e).message;
