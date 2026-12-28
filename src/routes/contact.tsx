import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { getContactData } from "@/functions/public";
import { isReal, whatsappUrl } from "@/lib/contact";
import { emptyEnquiry, enquirySteps, validateStep, type Enquiry } from "@/lib/enquiry";
import { EMPTY_BRIEF } from "@/lib/brief";
import { imageSrc } from "@/lib/media";
import { useSavedBoards } from "@/lib/saved-boards";
import { seoHead } from "@/lib/seo";
import {
  Choice,
  Consent,
  ContactFields,
  Field,
  FilesField,
  FormMessage,
  quietBtn,
  SentPanel,
  SubmitButton,
  useEnquiry,
  type Contact as ContactDetails,
} from "@/components/site/enquiry";
import { Img } from "@/components/site/Img";
import { CtaLink } from "@/components/site/Primitives";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/contact")({
  validateSearch: (s: Record<string, unknown>): { for?: "proposal" } =>
    s["for"] === "proposal" ? { for: "proposal" } : {},
  loader: () => getContactData(),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.["page.contact"].seoTitle ?? "Start a Project",
      description: loaderData?.["page.contact"].seoDescription ?? "",
      path: "/contact",
      matches,
    }),
  errorComponent: PageError,
  component: Contact,
});

function Contact() {
  const d = Route.useLoaderData();
  const proposal = Route.useSearch().for === "proposal";
  const page = d["page.contact"];
  const options = d["site.enquiry"];
  const contact = d["site.contact"];
  const [step, setStep] = useState(0);
  const [data, setData] = useState<Enquiry>(emptyEnquiry);
  const [preference, setPreference] = useState<ContactDetails["contactPreference"]>("");
  const [consent, setConsent] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [withBoards, setWithBoards] = useState(true);
  const { saved } = useSavedBoards();
  const f = useEnquiry(proposal ? "proposal" : "enquiry", "/contact");
  const { errors, setErrors } = f;
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const last = enquirySteps.length - 1;

  // After a step change, move focus to the new heading so keyboard and screen-reader users follow.
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [step]);
  const goTo = (i: number) => {
    moved.current = true;
    setStep(i);
  };
  const set = (k: keyof Enquiry) => (v: string) => {
    setData((x) => ({ ...x, [k]: v }));
    setErrors(({ [k]: _drop, ...rest }) => rest);
  };

  const next = async () => {
    const e = validateStep(step, data);
    if (step === last && !consent) e.consent = "Please confirm we may use your details to respond.";
    setErrors(e);
    if (Object.keys(e).length) return;
    if (step < last) return goTo(step + 1);
    const bad = await f.send(
      {
        ...data,
        contactPreference: preference,
        ...(withBoards && saved.length
          ? {
              brief: { ...EMPTY_BRIEF, inspiration: [`/inspiration?boards=${saved.join(",")}`] },
            }
          : {}),
      },
      consent,
      files,
    );
    if (bad) {
      const i = enquirySteps.findIndex((s) => s.fields.some((k) => bad[k]));
      if (i >= 0 && i < step) goTo(i);
    }
  };

  const wa = whatsappUrl(contact.whatsapp, "Hello VYORA, I would like to discuss a project.");
  return (
    <section className="grid lg:grid-cols-2">
      <div className="relative min-h-[52svh] overflow-hidden bg-ink text-ivory lg:min-h-svh">
        <Img
          src={imageSrc(page.heroImage, "courtyard")}
          alt={page.heroAlt}
          priority
          sizes="(min-width: 64rem) 50vw, 100vw"
          className="absolute inset-0 h-full w-full object-cover opacity-80"
        />
        <div className="scrim absolute inset-0" aria-hidden />
        <div className="relative flex min-h-[inherit] flex-col justify-end p-5 pt-32 md:p-14 lg:sticky lg:top-0 lg:h-svh">
          <h1 className="text-5xl leading-[1] md:text-7xl">
            {proposal ? "Ask for a proposal." : page.heroTitle}
          </h1>
          <div className="mt-8 grid gap-6 text-sm text-ivory/85 sm:grid-cols-2">
            {(isReal(contact.email) || isReal(contact.phone) || wa) && (
              <ul className="space-y-1">
                {isReal(contact.email) && (
                  <li>
                    <a className="underline" href={`mailto:${contact.email}`}>
                      {contact.email}
                    </a>
                  </li>
                )}
                {isReal(contact.phone) && (
                  <li>
                    <a className="underline" href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}>
                      {contact.phone}
                    </a>
                  </li>
                )}
                {wa && (
                  <li>
                    <a className="underline" href={wa} target="_blank" rel="noopener noreferrer">
                      Message on WhatsApp
                    </a>
                  </li>
                )}
              </ul>
            )}
            <ul className="space-y-1">
              {contact.studios.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="px-5 py-16 md:px-14 lg:py-32">
        <div className="w-full max-w-xl">
          {f.sent ? (
            <SentPanel
              sent={f.sent}
              onRetry={f.retryFiles}
              title={`Thank you, ${data.name.trim().split(/\s+/)[0]}.`}
              text={page.successText}
            >
              <CtaLink to="/projects" variant="ghost" className="mt-10">
                Look through the concepts
              </CtaLink>
            </SentPanel>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void next();
              }}
              noValidate
            >
              {f.trap}
              <p className="text-sm text-muted-foreground">
                Step {step + 1} of {enquirySteps.length}
              </p>
              <div className="mt-3 flex gap-1.5" aria-hidden>
                {enquirySteps.map((s, i) => (
                  <span
                    key={s.title}
                    className={`h-0.5 flex-1 transition-colors duration-500 ${i <= step ? "bg-bronze" : "bg-border"}`}
                  />
                ))}
              </div>
              <h2 ref={heading} tabIndex={-1} className="mt-10 text-4xl outline-hidden md:text-5xl">
                {enquirySteps[step]?.title}
              </h2>
              <div className="mt-10 space-y-9">
                {step === 0 && (
                  <ContactFields
                    value={{ ...data, contactPreference: preference }}
                    errors={errors}
                    onChange={(c) => {
                      setPreference(c.contactPreference);
                      for (const k of ["name", "email", "phone", "city"] as const)
                        if (c[k] !== data[k]) set(k)(c[k]);
                    }}
                  />
                )}
                {step === 1 && (
                  <>
                    <Choice
                      label="Project type"
                      options={options.projectTypes}
                      value={data.projectType}
                      onChange={set("projectType")}
                      error={errors.projectType}
                    />
                    <Choice
                      label="Property type"
                      options={options.propertyTypes}
                      value={data.propertyType}
                      onChange={set("propertyType")}
                      error={errors.propertyType}
                    />
                    <Field label="Approximate area in sq ft" optional error={errors.area}>
                      {(p) => (
                        <input
                          {...p}
                          inputMode="numeric"
                          value={data.area}
                          onChange={(e) => set("area")(e.target.value)}
                          maxLength={12}
                        />
                      )}
                    </Field>
                  </>
                )}
                {step === 2 && (
                  <>
                    <Choice
                      label="Estimated budget"
                      options={options.budgets}
                      value={data.budget}
                      onChange={set("budget")}
                      error={errors.budget}
                    />
                    <Choice
                      label="Expected timeline"
                      options={options.timelines}
                      value={data.timeline}
                      onChange={set("timeline")}
                      error={errors.timeline}
                    />
                  </>
                )}
                {step === 3 && (
                  <>
                    <Field
                      label="Tell us about the project"
                      hint="The space, how you'd like to use it, what matters most to you."
                      error={errors.description}
                    >
                      {(p) => (
                        <textarea
                          {...p}
                          rows={6}
                          value={data.description}
                          onChange={(e) => set("description")(e.target.value)}
                          maxLength={4000}
                        />
                      )}
                    </Field>
                    <FilesField files={files} onChange={setFiles} />
                    {saved.length > 0 && (
                      <label className="flex items-start gap-3 text-sm">
                        <input
                          type="checkbox"
                          checked={withBoards}
                          onChange={(e) => setWithBoards(e.target.checked)}
                          className="mt-0.5 h-4 w-4 accent-[var(--bronze)]"
                        />
                        <span>
                          Include my {saved.length} saved {saved.length === 1 ? "board" : "boards"}{" "}
                          from the{" "}
                          <Link to="/inspiration" className="underline underline-offset-4">
                            inspiration studio
                          </Link>
                        </span>
                      </label>
                    )}
                    <Consent
                      text={page.consentText}
                      checked={consent}
                      onChange={(v) => {
                        setConsent(v);
                        setErrors(({ consent: _drop, ...rest }) => rest);
                      }}
                      error={errors.consent}
                    />
                  </>
                )}
                <FormMessage>{f.message}</FormMessage>
              </div>
              <div className="mt-12 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => goTo(step - 1)}
                  className={`${quietBtn} ${step === 0 ? "invisible" : ""}`}
                >
                  Back
                </button>
                <SubmitButton sending={f.status === "sending"}>
                  {step === last ? "Send enquiry" : "Continue"}
                </SubmitButton>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
