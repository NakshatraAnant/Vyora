import { Link, type LinkProps } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { Reveal } from "./Reveal";

export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p className={`eyebrow flex items-center gap-3 text-bronze ${className}`}>
      <span className="h-px w-8 bg-current" aria-hidden />
      {children}
    </p>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  intro,
  className = "",
}: {
  eyebrow: string;
  title: ReactNode;
  intro?: ReactNode;
  className?: string;
}) {
  return (
    <Reveal className={`max-w-3xl ${className}`}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="mt-6 text-4xl leading-[1.05] md:text-6xl">{title}</h2>
      {intro && (
        <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg">
          {intro}
        </p>
      )}
    </Reveal>
  );
}

type Btn = {
  to: NonNullable<LinkProps["to"]>;
  children: ReactNode;
  variant?: "solid" | "ghost" | "light" | "outline-light";
  className?: string;
};
const styles: Record<NonNullable<Btn["variant"]>, string> = {
  solid: "bg-primary text-primary-foreground hover:bg-bronze",
  ghost:
    "border border-foreground/30 text-foreground hover:border-foreground hover:bg-foreground hover:text-background",
  light: "bg-ivory text-ink hover:bg-bronze hover:text-ivory",
  "outline-light": "border border-ivory/50 text-ivory hover:bg-ivory hover:text-ink",
};
export function CtaLink({ to, children, variant = "solid", className = "" }: Btn) {
  return (
    <Link
      to={to}
      className={`group inline-flex items-center gap-3 px-7 py-4 text-xs font-medium uppercase tracking-[0.2em] transition-colors duration-500 ${styles[variant]} ${className}`}
    >
      {children}
      <ArrowRight className="h-4 w-4 transition-transform duration-500 group-hover:translate-x-1" />
    </Link>
  );
}

export function TextLink({
  to,
  children,
}: {
  to: NonNullable<LinkProps["to"]>;
  children: ReactNode;
}) {
  return (
    <Link
      to={to}
      className="group inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.2em]"
    >
      <span className="link-underline pb-1">{children}</span>
      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-500 group-hover:translate-x-1" />
    </Link>
  );
}

export function ConceptTag({ className = "" }: { className?: string }) {
  return (
    <span
      className={`eyebrow inline-block border border-current px-2 py-1 text-[0.6rem] ${className}`}
    >
      Concept Visualisation
    </span>
  );
}
