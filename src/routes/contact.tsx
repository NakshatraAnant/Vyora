import { createFileRoute, Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Loader2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { getContactData, submitEnquiry } from "@/functions/public";
import { imageSrc } from "@/lib/media";
import { seoHead } from "@/lib/seo";
import { emptyEnquiry, enquirySteps, validateStep, type Enquiry, type Errors } from "@/lib/enquiry";
import { CtaLink } from "@/components/site/Primitives";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/contact")({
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
  const page = d["page.contact"];
  const options = d["site.enquiry"];
  const contact = d["site.contact"];
  const [step, setStep] = useState(0);
  const [data, setData] = useState<Enquiry>(emptyEnquiry);
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [formError, setFormError] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);
  const startedAt = useRef(0);
  const last = enquirySteps.length - 1;

  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  const set = (k: keyof Enquiry) => (v: string) => {
    setData((x) => ({ ...x, [k]: v }));
    setErrors((e) => {
      const n = { ...e };
      delete n[k];
      return n;
    });
  };
  const next = async () => {
    const e = validateStep(step, data);
    if (step === last && !consent) e.consent = "Please confirm we may use your details to respond.";
    setErrors(e);
    if (Object.keys(e).length) return;
    if (step < last) return setStep(step + 1);
    setStatus("sending");
    setFormError(null);
    try {
      const res = await submitEnquiry({
        data: {
          ...data,
          consent,
          website: honeypot,
          elapsedMs: Date.now() - startedAt.current,
          sourcePath: "/contact",
        },
      });
      if (res.ok) {
        setReference(res.reference.startsWith("VY-2") ? res.reference : null);
        setStatus("done");
        return;
      }
      setStatus("idle");
      setFormError(res.message);
      if (res.fieldErrors) {
        setErrors(res.fieldErrors);
        // Jump back to the first step that has a problem.
        const bad = enquirySteps.findIndex((s) => s.fields.some((f) => res.fieldErrors?.[f]));
        if (bad >= 0 && bad < step) setStep(bad);
      }
    } catch {
      setStatus("idle");
      setFormError("We couldn't reach our server. Please check your connection and try again.");
    }
  };

  return (
    <section className="grid min-h-svh lg:grid-cols-2">
      <div className="relative min-h-[50svh] overflow-hidden bg-ink text-ivory lg:min-h-svh">
        <motion.img
          src={imageSrc(page.heroImage, "courtyard")}
          alt={page.heroAlt}
          fetchPriority="high"
          initial={{ scale: 1.1 }}
          animate={{ scale: 1 }}
          transition={{ duration: 2 }}
          className="absolute inset-0 h-full w-full object-cover opacity-70"
        />
        <div className="scrim absolute inset-0" aria-hidden />
        <div className="relative flex h-full flex-col justify-end p-8 pt-32 md:p-14 lg:sticky lg:top-0 lg:h-svh">
          <p className="eyebrow text-stone">{page.heroEyebrow}</p>
          <h1 className="mt-6 text-5xl leading-[1] md:text-7xl">{page.heroTitle}</h1>
          <div className="mt-10 grid gap-6 text-sm text-ivory/75 sm:grid-cols-2">
            <div>
              <p className="eyebrow text-stone">Contact</p>
              <p className="mt-2">{contact.email}</p>
              <p>{contact.phone}</p>
            </div>
            <div>
              <p className="eyebrow text-stone">Studios</p>
              {contact.studios.map((s) => (
                <p key={s} className="mt-2">
                  {s}
                </p>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center px-5 py-20 md:px-14 lg:pt-32">
        <div className="w-full max-w-xl">
          {status === "done" ? (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              role="status"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-bronze text-ivory">
                <Check className="h-6 w-6" />
              </span>
              <h2 className="mt-8 text-5xl">Thank you, {data.name.split(" ")[0]}.</h2>
              <p className="mt-5 text-lg leading-relaxed text-muted-foreground">
                Your enquiry for a {data.projectType.toLowerCase()} project in {data.city} has been
                received. {page.successText}
              </p>
              {reference && (
                <p className="mt-4 text-sm text-muted-foreground">
                  Your reference: <span className="font-medium text-foreground">{reference}</span>
                </p>
              )}
              <CtaLink to="/projects" variant="ghost" className="mt-10">
                Explore concepts meanwhile
              </CtaLink>
            </motion.div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void next();
              }}
              noValidate
            >
              {/* Honeypot: hidden from people and assistive tech; bots tend to fill it. */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                <label>
                  Website
                  <input
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </label>
              </div>
              <ol className="flex gap-2" aria-label="Progress">
                {enquirySteps.map((s, i) => (
                  <li key={s.title} className="flex-1">
                    <span
                      className={`block h-0.5 transition-colors duration-500 ${i <= step ? "bg-bronze" : "bg-border"}`}
                    />
                    <span
                      className={`eyebrow mt-3 hidden text-[0.6rem] sm:block ${i === step ? "text-foreground" : "text-muted-foreground"}`}
                    >
                      {s.title}
                    </span>
                  </li>
                ))}
              </ol>
              <p className="eyebrow mt-10 text-bronze">
                Step {step + 1} of {enquirySteps.length}
              </p>
              <AnimatePresence mode="wait">
                <motion.div
                  key={step}
                  initial={{ opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -24 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="mt-4"
                >
                  <h2 className="text-4xl md:text-5xl">{enquirySteps[step]?.title}</h2>
                  <div className="mt-10 space-y-8">
                    {step === 0 && (
                      <>
                        <Field label="Full name" error={errors.name}>
                          <input
                            className={inputCls}
                            value={data.name}
                            onChange={(e) => set("name")(e.target.value)}
                            autoComplete="name"
                            maxLength={120}
                            aria-invalid={!!errors.name}
                          />
                        </Field>
                        <Field label="Email" error={errors.email}>
                          <input
                            type="email"
                            className={inputCls}
                            value={data.email}
                            onChange={(e) => set("email")(e.target.value)}
                            autoComplete="email"
                            maxLength={200}
                            aria-invalid={!!errors.email}
                          />
                        </Field>
                        <div className="grid gap-8 sm:grid-cols-2">
                          <Field label="Phone" error={errors.phone}>
                            <input
                              type="tel"
                              className={inputCls}
                              value={data.phone}
                              onChange={(e) => set("phone")(e.target.value)}
                              autoComplete="tel"
                              maxLength={30}
                              aria-invalid={!!errors.phone}
                            />
                          </Field>
                          <Field label="City" error={errors.city}>
                            <input
                              className={inputCls}
                              value={data.city}
                              onChange={(e) => set("city")(e.target.value)}
                              autoComplete="address-level2"
                              maxLength={80}
                              aria-invalid={!!errors.city}
                            />
                          </Field>
                        </div>
                      </>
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
                        <Field label="Property type" error={errors.propertyType}>
                          <select
                            className={inputCls}
                            value={data.propertyType}
                            onChange={(e) => set("propertyType")(e.target.value)}
                            aria-invalid={!!errors.propertyType}
                          >
                            <option value="">Select…</option>
                            {options.propertyTypes.map((o) => (
                              <option key={o}>{o}</option>
                            ))}
                          </select>
                        </Field>
                        <Field label="Approximate area (sq ft) — optional" error={errors.area}>
                          <input
                            inputMode="numeric"
                            className={inputCls}
                            value={data.area}
                            onChange={(e) => set("area")(e.target.value)}
                            maxLength={12}
                            aria-invalid={!!errors.area}
                          />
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
                        <Field label="Tell us about your project" error={errors.description}>
                          <textarea
                            rows={6}
                            className={`${inputCls} resize-none`}
                            value={data.description}
                            onChange={(e) => set("description")(e.target.value)}
                            maxLength={4000}
                            placeholder="The space, how you'd like to use it, what matters most to you…"
                            aria-invalid={!!errors.description}
                          />
                        </Field>
                        <div>
                          <label className="flex items-start gap-3 text-sm leading-relaxed text-muted-foreground">
                            <input
                              type="checkbox"
                              checked={consent}
                              onChange={(e) => {
                                setConsent(e.target.checked);
                                setErrors((x) => {
                                  const n = { ...x };
                                  delete n.consent;
                                  return n;
                                });
                              }}
                              className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-bronze,#9a7b56)]"
                              aria-invalid={!!errors.consent}
                            />
                            <span>
                              {page.consentText}{" "}
                              <Link
                                to="/privacy"
                                className="underline underline-offset-4 hover:text-foreground"
                              >
                                Privacy Policy
                              </Link>
                            </span>
                          </label>
                          {errors.consent && (
                            <p role="alert" className="mt-2 text-sm text-destructive">
                              {errors.consent}
                            </p>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </motion.div>
              </AnimatePresence>
              {formError && (
                <p
                  role="alert"
                  className="mt-8 border-l-2 border-destructive pl-4 text-sm text-destructive"
                >
                  {formError}
                </p>
              )}
              <div className="mt-12 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep(step - 1)}
                  disabled={step === 0}
                  className="text-xs uppercase tracking-[0.2em] text-muted-foreground hover:text-foreground disabled:invisible"
                >
                  ← Back
                </button>
                <button
                  type="submit"
                  disabled={status === "sending"}
                  className="inline-flex items-center gap-3 bg-primary px-8 py-4 text-xs font-medium uppercase tracking-[0.2em] text-primary-foreground transition-colors hover:bg-bronze disabled:opacity-60"
                >
                  {status === "sending" && <Loader2 className="h-4 w-4 animate-spin" />}
                  {step === last
                    ? status === "sending"
                      ? "Sending…"
                      : "Submit enquiry"
                    : "Continue"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

const inputCls =
  "w-full border-0 border-b border-input bg-transparent px-0 py-3 text-lg outline-hidden transition-colors focus:border-bronze";

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="eyebrow text-muted-foreground">{label}</span>
      <div className="mt-1">{children}</div>
      {error && (
        <span role="alert" className="mt-2 block text-sm text-destructive">
          {error}
        </span>
      )}
    </label>
  );
}

function Choice({
  label,
  options,
  value,
  onChange,
  error,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
  error?: string | undefined;
}) {
  return (
    <fieldset>
      <legend className="eyebrow text-muted-foreground">{label}</legend>
      <div className="mt-4 flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            onClick={() => onChange(o)}
            aria-pressed={value === o}
            className={`border px-4 py-2.5 text-sm transition-colors ${value === o ? "border-primary bg-primary text-primary-foreground" : "border-input hover:border-foreground"}`}
          >
            {o}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}
