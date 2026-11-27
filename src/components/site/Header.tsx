import { Link, useRouterState } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { asTo, useSiteShell } from "./shell";

export function Logo({ className = "" }: { className?: string }) {
  return <span className={`font-serif text-2xl tracking-[0.32em] ${className}`}>VYORA</span>;
}

export function Header() {
  const nav = useSiteShell()["site.navigation"].items;
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // Pages that open with a dark full-bleed image get a transparent header.
  const overImage = !["/privacy", "/terms", "/contact"].includes(pathname);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);

  const solid = scrolled || !overImage;
  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-700 ${
          solid
            ? "border-b border-border bg-background/90 text-foreground backdrop-blur-md"
            : "text-ivory"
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
                className="link-underline pb-1 text-[0.8rem] tracking-wide opacity-85 hover:opacity-100"
                activeProps={{ className: "opacity-100 !bg-[length:100%_1px]" }}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-4">
            <Link
              to="/contact"
              className={`hidden px-5 py-3 text-[0.7rem] font-medium uppercase tracking-[0.2em] transition-colors duration-500 sm:inline-block ${
                solid
                  ? "bg-primary text-primary-foreground hover:bg-bronze"
                  : "border border-ivory/60 hover:bg-ivory hover:text-ink"
              }`}
            >
              Start a Project
            </Link>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="xl:hidden"
              aria-label="Open menu"
              aria-expanded={open}
            >
              <Menu className="h-6 w-6" />
            </button>
          </div>
        </div>
      </header>
      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            initial={{ clipPath: "inset(0 0 100% 0)" }}
            animate={{ clipPath: "inset(0 0 0% 0)" }}
            exit={{ clipPath: "inset(0 0 100% 0)" }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[60] flex flex-col bg-ink text-ivory"
          >
            <div className="container-lux flex h-20 items-center justify-between">
              <Logo />
              <button type="button" onClick={() => setOpen(false)} aria-label="Close menu">
                <X className="h-6 w-6" />
              </button>
            </div>
            <nav
              aria-label="Mobile"
              className="container-lux flex flex-1 flex-col justify-center gap-2"
            >
              {[{ to: "/", label: "Home" }, ...nav].map((n, i) => (
                <motion.div
                  key={n.to}
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25 + i * 0.05, duration: 0.7 }}
                >
                  <Link
                    to={asTo(n.to)}
                    className="font-serif text-4xl leading-tight hover:text-bronze sm:text-5xl"
                  >
                    {n.label}
                  </Link>
                </motion.div>
              ))}
            </nav>
            <div className="container-lux pb-10">
              <Link
                to="/contact"
                className="inline-block bg-ivory px-7 py-4 text-xs uppercase tracking-[0.2em] text-ink"
              >
                Start a Project
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
