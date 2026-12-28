import { Link, useRouterState } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { asTo, useSiteShell } from "./shell";

export function Logo({ className = "" }: { className?: string }) {
  return <span className={`font-serif text-2xl tracking-[0.32em] ${className}`}>VYORA</span>;
}

/** Pages that open with a dark full-width image; the header sits on top of it. */
const OVER_IMAGE = [
  /^\/$/,
  /^\/(about|what-we-do|homes|atelier|workplace|projects|materials|insights|philosophy|process|partners)\/?$/,
  /^\/(projects|insights|locations)\/[^/]+\/?$/,
];
const MORE = [
  { to: "/what-we-do", label: "Services" },
  { to: "/process", label: "Process" },
  { to: "/insights", label: "Journal" },
  { to: "/consultation", label: "Consultation" },
  { to: "/brief", label: "Design brief" },
  { to: "/faqs", label: "Questions" },
] as const;

export function Header() {
  const nav = useSiteShell()["site.navigation"].items;
  const [scrolled, setScrolled] = useState(false);
  const menu = useRef<HTMLDialogElement>(null);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const filtered = useRouterState({
    select: (s) => "category" in (s.location.search as Record<string, unknown>),
  });
  // A filtered journal opens on the plain background.
  const overImage =
    OVER_IMAGE.some((r) => r.test(pathname)) && !(filtered && pathname.startsWith("/insights"));

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => menu.current?.close(), [pathname]);

  const solid = scrolled || !overImage;
  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-colors duration-500 ${
          solid ? "border-b border-border bg-background text-foreground" : "text-ivory"
        }`}
      >
        <div className="container-lux flex h-20 items-center justify-between gap-6">
          <Link to="/" aria-label="VYORA home">
            <Logo />
          </Link>
          <nav aria-label="Primary" className="hidden items-center gap-7 xl:flex">
            {nav.map((n) => (
              <Link
                key={n.to}
                to={asTo(n.to)}
                className="link-underline pb-1 text-sm"
                activeProps={{ className: "!bg-[length:100%_1px]" }}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link
              to="/contact"
              className={`hidden px-5 py-3 text-sm font-medium transition-colors duration-300 sm:inline-block ${
                solid
                  ? "bg-primary text-primary-foreground hover:bg-bronze"
                  : "border border-ivory/60 hover:bg-ivory hover:text-ink"
              }`}
            >
              Start a project
            </Link>
            <button
              type="button"
              onClick={() => menu.current?.showModal()}
              className="-mr-2 p-2.5 xl:hidden"
              aria-label="Open menu"
              aria-haspopup="dialog"
            >
              <Menu className="h-6 w-6" />
            </button>
          </div>
        </div>
      </header>
      <dialog
        ref={menu}
        aria-label="Menu"
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-ink p-0 text-ivory opacity-100 transition-opacity duration-300 starting:open:opacity-0"
      >
        <div className="flex min-h-full flex-col">
          <div className="container-lux flex h-20 items-center justify-between">
            <Logo />
            <button
              type="button"
              onClick={() => menu.current?.close()}
              aria-label="Close menu"
              className="-mr-2 p-2.5"
            >
              <X className="h-6 w-6" />
            </button>
          </div>
          <nav aria-label="Mobile" className="container-lux flex-1 py-6">
            <ul>
              {nav.map((n) => (
                <li key={n.to}>
                  <Link
                    to={asTo(n.to)}
                    onClick={() => menu.current?.close()}
                    className="block py-1.5 font-serif text-4xl hover:text-bronze"
                  >
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
            <ul className="mt-8 grid grid-cols-2 gap-x-6 border-t border-ivory/20 pt-6">
              {MORE.map((n) => (
                <li key={n.to}>
                  <Link
                    to={n.to}
                    onClick={() => menu.current?.close()}
                    className="block py-2.5 text-base text-ivory/85 hover:text-bronze"
                  >
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="container-lux pb-10">
            <Link
              to="/contact"
              onClick={() => menu.current?.close()}
              className="block bg-ivory px-7 py-4 text-center text-sm font-medium text-ink"
            >
              Start a project
            </Link>
          </div>
        </div>
      </dialog>
    </>
  );
}
