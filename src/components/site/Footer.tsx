import { Link, type LinkProps } from "@tanstack/react-router";
import { isReal, whatsappUrl } from "@/lib/contact";
import { asTo, useSiteShell } from "./shell";
import { Logo } from "./Header";

const STUDIO = [
  { to: "/about", label: "About" },
  { to: "/philosophy", label: "Philosophy" },
  { to: "/process", label: "Process" },
  { to: "/insights", label: "Journal" },
  { to: "/faqs", label: "Questions" },
  { to: "/partners", label: "Partners" },
] as const;
const BEGIN = [
  { to: "/contact", label: "Start a project" },
  { to: "/consultation", label: "Consultation" },
  { to: "/brief", label: "Design brief" },
  { to: "/estimate", label: "Budget" },
  { to: "/inspiration", label: "Inspiration" },
  { to: "/locations", label: "Where we work" },
] as const;
const LEGAL = [
  { to: "/privacy", label: "Privacy" },
  { to: "/terms", label: "Terms" },
  { to: "/service-scope", label: "Service scope" },
  { to: "/cancellation", label: "Cancellation" },
  { to: "/disclosures", label: "Disclosures" },
] as const;

export function Footer() {
  const shell = useSiteShell();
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
        <FooterCol
          title="Practice"
          links={[
            ...shell.footer.verticals.map((v) => ({ to: asTo(v.to), label: v.label })),
            { to: "/what-we-do", label: "Services" },
            { to: "/projects", label: "Projects" },
            { to: "/materials", label: "Materials" },
          ]}
        />
        <FooterCol title="Studio" links={STUDIO} />
        <FooterCol title="Begin" links={BEGIN} />
        <div className="md:col-span-2">
          <h3 className="eyebrow text-warm-grey">Contact</h3>
          <ul className="mt-5 space-y-2 text-sm">
            {isReal(contact.email) && (
              <li>
                <a href={`mailto:${contact.email}`} className="link-underline pb-0.5">
                  {contact.email}
                </a>
              </li>
            )}
            {isReal(contact.phone) && (
              <li>
                <a
                  href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}
                  className="link-underline pb-0.5"
                >
                  {contact.phone}
                </a>
              </li>
            )}
            {whatsappUrl(contact.whatsapp) && (
              <li>
                <a
                  href={whatsappUrl(contact.whatsapp)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-underline pb-0.5"
                >
                  WhatsApp
                </a>
              </li>
            )}
            <li className="pt-2 text-warm-grey">{contact.citiesLine}</li>
          </ul>
          {social.length > 0 && (
            <ul className="mt-6 flex gap-4 text-sm" aria-label="Social media">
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
          <nav aria-label="Legal" className="flex flex-wrap gap-x-6 gap-y-2">
            {LEGAL.map((l) => (
              <Link key={l.to} to={l.to} className="hover:text-ivory">
                {l.label}
              </Link>
            ))}
          </nav>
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
  links: readonly { to: NonNullable<LinkProps["to"]>; label: string }[];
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
