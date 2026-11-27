import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { resetPassword } from "@/functions/auth";
import { decodeError } from "@/lib/client-errors";
import { Logo } from "@/components/site/Header";

export const Route = createFileRoute("/admin_/reset")({
  validateSearch: (s: Record<string, unknown>): { token?: string } =>
    typeof s["token"] === "string" ? { token: s["token"] } : {},
  head: () => ({
    meta: [
      { title: "Reset password — VYORA Admin" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: Reset,
});

function Reset() {
  const { token } = Route.useSearch();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw !== pw2) return setError("The passwords do not match.");
    setState("busy");
    setError(null);
    try {
      await resetPassword({ data: { token: token ?? "", password: pw } });
      setState("done");
    } catch (err) {
      setError(decodeError(err).message);
      setState("idle");
    }
  };
  const field =
    "mt-1 w-full border-0 border-b border-ivory/30 bg-transparent py-2 text-lg outline-hidden focus:border-bronze";
  return (
    <div className="grid min-h-svh place-items-center bg-ink px-4 text-ivory">
      <div className="w-full max-w-sm">
        <Logo className="text-2xl" />
        <h1 className="mt-10 text-4xl">Set a new password.</h1>
        {!token ? (
          <p className="mt-6 text-sm text-warm-grey">
            This link is incomplete. Ask an administrator for a new reset link.
          </p>
        ) : state === "done" ? (
          <p className="mt-6 text-sm">
            Your password has been updated.{" "}
            <Link to="/admin/login" className="underline">
              Sign in
            </Link>
          </p>
        ) : (
          <form onSubmit={submit} className="mt-8 space-y-5">
            <label className="block">
              <span className="text-xs uppercase tracking-[0.14em] text-warm-grey">
                New password
              </span>
              <input
                type="password"
                autoComplete="new-password"
                className={field}
                value={pw}
                onChange={(e) => setPw(e.target.value)}
              />
            </label>
            <label className="block">
              <span className="text-xs uppercase tracking-[0.14em] text-warm-grey">
                Confirm password
              </span>
              <input
                type="password"
                autoComplete="new-password"
                className={field}
                value={pw2}
                onChange={(e) => setPw2(e.target.value)}
              />
            </label>
            <p className="text-xs text-warm-grey">
              At least 12 characters, including a letter and a number.
            </p>
            {error && (
              <p role="alert" className="text-sm text-red-300">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={state === "busy" || !pw}
              className="w-full bg-ivory px-6 py-3.5 text-xs font-medium uppercase tracking-[0.2em] text-ink hover:bg-bronze hover:text-ivory disabled:opacity-50"
            >
              Update password
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
