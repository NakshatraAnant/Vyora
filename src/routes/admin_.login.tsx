import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { getAdminSession, login } from "@/functions/auth";
import { decodeError } from "@/lib/client-errors";
import { Logo } from "@/components/site/Header";

/** Only same-site relative paths are honoured after sign-in (no open redirects). */
const safeRedirect = (r: unknown) =>
  typeof r === "string" && r.startsWith("/admin") && !r.startsWith("//") ? r : "/admin";

export const Route = createFileRoute("/admin_/login")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string } =>
    typeof s["redirect"] === "string" ? { redirect: s["redirect"] } : {},
  beforeLoad: async ({ search }) => {
    if (await getAdminSession()) throw redirect({ href: safeRedirect(search.redirect) });
  },
  head: () => ({
    meta: [{ title: "Sign in — VYORA Admin" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: Login,
});

function Login() {
  const search = Route.useSearch();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login({ data: { email, password } });
      await router.invalidate();
      await router.navigate({ href: safeRedirect(search.redirect) });
    } catch (err) {
      setError(decodeError(err).message);
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-svh place-items-center bg-ink px-4 text-ivory">
      <form onSubmit={submit} className="w-full max-w-sm" noValidate>
        <Logo className="text-2xl" />
        <p className="mt-2 text-[0.65rem] uppercase tracking-[0.2em] text-warm-grey">
          Team sign-in
        </p>
        <h1 className="mt-10 text-4xl">Welcome back.</h1>
        <div className="mt-8 space-y-5">
          <label className="block">
            <span className="text-xs uppercase tracking-[0.14em] text-warm-grey">Email</span>
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full border-0 border-b border-ivory/30 bg-transparent py-2 text-lg outline-hidden focus:border-bronze"
            />
          </label>
          <label className="block">
            <span className="text-xs uppercase tracking-[0.14em] text-warm-grey">Password</span>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full border-0 border-b border-ivory/30 bg-transparent py-2 text-lg outline-hidden focus:border-bronze"
            />
          </label>
        </div>
        {error && (
          <p role="alert" className="mt-5 text-sm text-red-300">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy || !email || !password}
          className="mt-8 inline-flex w-full items-center justify-center gap-2 bg-ivory px-6 py-3.5 text-xs font-medium uppercase tracking-[0.2em] text-ink transition-colors hover:bg-bronze hover:text-ivory disabled:opacity-50"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Sign in
        </button>
        <p className="mt-6 text-xs text-warm-grey">
          Accounts are created by an administrator. Forgotten your password? Ask an administrator
          for a reset link.
        </p>
      </form>
    </div>
  );
}
