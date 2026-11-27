import { Link, type LinkProps } from "@tanstack/react-router";
import { asTo, useSiteShell } from "./shell";
import { Logo } from "./Header";

export function Footer() {
  const shell = useSiteShell();
  const nav = shell["site.navigation"].items;
  const contact = shell["site.contact"];
  const general = shell["site.general"];
  const social = contact.social.filter(
    (x) => x.url.startsWith("https://") || x.url.startsWith("http://"),
  );
  return (
    <footer className="bg-ink text-ivory/80">
      <div className="container-lux grid gap-14 py-20 md:grid-cols-12">
        <div className="md:col-span-4">
          <Logo className="text-ivory" />
          <p className="mt-2 eyebrow text-warm-grey">{general.descriptor}</p>
          <p className="mt-6 max-w-sm font-serif text-2xl leading-snug text-ivory">
            {general.tagline}
          </p>
        </div>
        <FooterCol title="Explore" links={nav.map((n) => ({ to: asTo(n.to), label: n.label }))} />
        <FooterCol
          title="Verticals"
          links={[
            { to: "/homes", label: "VYORA Homes" },
            { to: "/atelier", label: "VYORA Atelier" },
            { to: "/workplace", label: "VYORA Workplace" },
          ]}
        />
        <FooterCol
          title="Services"
          links={[
            { to: "/what-we-do", label: "Residential Design & Build" },
            { to: "/what-we-do", label: "Interior Execution" },
            { to: "/what-we-do", label: "Workplace Fit-out" },
            { to: "/what-we-do", label: "Renovation" },
          ]}
        />
        <div className="md:col-span-2">
          <h3 className="eyebrow text-warm-grey">Contact</h3>
          <ul className="mt-5 space-y-2 text-sm">
            <li>{contact.email}</li>
            <li>{contact.phone}</li>
            <li className="pt-2 text-warm-grey">{contact.citiesLine}</li>
          </ul>
          {social.length > 0 && (
            <ul
              className="mt-6 flex gap-4 text-xs uppercase tracking-[0.18em]"
              aria-label="Social media"
            >
              {social.map((s) => (
                <li key={s.label}>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link-underline pb-1 hover:text-ivory"
                  >
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="border-t border-ivory/10">
        <div className="container-lux flex flex-col gap-4 py-6 text-xs text-warm-grey sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} VYORA. All rights reserved. {general.copyrightNote}
          </p>
          <div className="flex gap-6">
            <Link to="/privacy" className="hover:text-ivory">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-ivory">
              Terms & Conditions
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({
  title,
  links,
}: {
  title: string;
  links: { to: NonNullable<LinkProps["to"]>; label: string }[];
}) {
  return (
    <div className="md:col-span-2">
      <h3 className="eyebrow text-warm-grey">{title}</h3>
      <ul className="mt-5 space-y-2 text-sm">
        {links.map((l) => (
          <li key={l.label}>
            <Link to={l.to} className="link-underline pb-0.5 hover:text-ivory">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
