import { useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { decodeError } from "@/lib/client-errors";

/** Error state for public pages whose data failed to load (keeps the site header/footer). */
export function PageError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  const e = decodeError(error);
  return (
    <section className="container-lux flex min-h-[70svh] flex-col items-center justify-center py-40 text-center">
      <p className="eyebrow text-bronze">Temporarily unavailable</p>
      <h1 className="mt-6 text-4xl md:text-5xl">This page didn't load.</h1>
      <p className="mt-4 max-w-md text-muted-foreground">{e.message}</p>
      <button
        type="button"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
        className="mt-10 bg-primary px-7 py-4 text-xs font-medium uppercase tracking-[0.2em] text-primary-foreground transition-colors hover:bg-bronze"
      >
        Try again
      </button>
    </section>
  );
}
