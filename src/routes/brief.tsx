import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { getToolData } from "@/functions/public";
import {
  BRIEF_LABELS,
  briefNotes,
  briefSchema,
  briefSummary,
  EMPTY_BRIEF,
  type LeadBrief,
} from "@/lib/brief";
import { imageSrc } from "@/lib/media";
import { useSavedBoards } from "@/lib/saved-boards";
import { seoHead } from "@/lib/seo";
import {
  Choice,
  Consent,
  ContactFields,
  emptyContact,
  Field,
  FilesField,
  FormMessage,
  MultiChoice,
  primaryBtn,
  quietBtn,
  SentPanel,
  SubmitButton,
  useEnquiry,
} from "@/components/site/enquiry";
import { Img } from "@/components/site/Img";
import { CtaLink } from "@/components/site/Primitives";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/brief")({
  loader: () => getToolData(),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.["page.brief"].seoTitle ?? "Design brief",
      description: loaderData?.["page.brief"].seoDescription ?? "",
      path: "/brief",
      matches,
    }),
  errorComponent: PageError,
  component: Brief,
});

const str = z.string().max(200).default("");
const draftSchema = z.object({
  projectType: str,
  propertyType: str,
  city: str,
  area: str,
  budget: str,
  timeline: str,
  brief: briefSchema,
});
type Draft = z.output<typeof draftSchema>;
const EMPTY: Draft = draftSchema.parse({ brief: {} });
const KEY = "vyora.brief";

const QUESTIONS = [
  "What kind of project is it?",
  "What kind of property?",
  "Where is it?",
  "How big is it?",
  "What needs doing?",
  "Which rooms feel right?",
  "What matters most?",
  "What level of finish?",
  "What budget are you thinking of?",
  "When would you like it done?",
] as const;

function Brief() {
  const d = Route.useLoaderData();
  const c = d["page.brief"];
  const o = d["site.enquiry"];
  const b = d["site.brief"];
  const [a, setA] = useState<Draft>(EMPTY);
  const [step, setStep] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  const [resumed, setResumed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const loaded = useRef(false);

  // The draft lives in this browser only, so a closed tab doesn't lose the answers.
  useEffect(() => {
    try {
      const p = draftSchema.safeParse(JSON.parse(localStorage.getItem(KEY) ?? "null"));
      if (p.success) {
        setA(p.data);
        setResumed(true);
      }
    } catch {
      /* no usable draft */
    }
    loaded.current = true;
  }, []);
  useEffect(() => {
    if (!loaded.current || a === EMPTY) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(a));
    } catch {
      /* storage blocked: the brief still works for this visit */
    }
  }, [a]);
  useEffect(() => {
    if (step >= 0) heading.current?.focus();
  }, [step]);

  const set = (patch: Partial<Omit<Draft, "brief">>) => {
    setError(null);
    setA((x) => ({ ...x, ...patch }));
  };
  const setB = (patch: Partial<LeadBrief>) =>
    setA((x) => ({ ...x, brief: { ...x.brief, ...patch } }));
  const clear = () => {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* nothing stored */
    }
    setA(EMPTY);
    setResumed(false);
    setStep(0);
  };

  const problem = () => {
    if (step === 0 && !a.projectType) return "Please choose one to continue.";
    if (step === 1 && !a.propertyType) return "Please choose one to continue.";
    if (step === 2 && !a.city.trim()) return "Please tell us the city.";
    if (step === 3 && a.area && !/^\d{1,7}$/.test(a.area.replace(/[,\s]/g, "")))
      return "Please enter the area as a number of square feet.";
    if (step === 8 && !a.budget) return "Please choose one to continue.";
    if (step === 9 && !a.timeline) return "Please choose one to continue.";
    return null;
  };

  if (step === -1)
    return (
      <section className="container-lux grid min-h-svh items-center gap-12 pb-20 pt-36 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <h1 className="text-5xl leading-[1] md:text-7xl">{c.title}</h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-muted-foreground">{c.intro}</p>
          <div className="mt-10 flex flex-wrap items-center gap-6">
            <button type="button" className={primaryBtn} onClick={() => setStep(0)}>
              {resumed ? "Continue your brief" : "Begin"}
            </button>
            {resumed && (
              <button type="button" className={quietBtn} onClick={clear}>
                Start again
              </button>
            )}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 lg:col-span-6" aria-hidden>
          {b.styles.slice(0, 6).map((s, i) => (
            <Img
              key={s.title}
              src={imageSrc(s.image)}
              alt=""
              sizes="(min-width: 64rem) 16vw, 32vw"
              className={`aspect-[3/4] w-full object-cover ${i % 3 === 1 ? "translate-y-8" : ""}`}
            />
          ))}
        </div>
      </section>
    );

  if (step >= QUESTIONS.length)
    return <Result a={a} consentText={d["page.contact"].consentText} onEdit={setStep} />;

  const q = QUESTIONS[step]!;
  return (
    <section className="container-lux min-h-svh pb-24 pt-36">
      <div
        className="h-0.5 bg-border"
        role="progressbar"
        aria-label="Questions answered"
        aria-valuemin={0}
        aria-valuemax={QUESTIONS.length}
        aria-valuenow={step}
      >
        <div
          className="h-full bg-bronze transition-[width] duration-500"
          style={{ width: `${((step + 1) / QUESTIONS.length) * 100}%` }}
        />
      </div>
      <form
        noValidate
        className="mt-12"
        onSubmit={(e) => {
          e.preventDefault();
          const p = problem();
          setError(p);
          if (!p) setStep(step + 1);
        }}
      >
        <p className="text-sm text-muted-foreground">
          {step + 1} of {QUESTIONS.length}
        </p>
        <h1
          ref={heading}
          tabIndex={-1}
          className="mt-3 max-w-3xl text-4xl outline-hidden md:text-6xl"
        >
          {q}
        </h1>
        <div className="mt-10 min-h-48 max-w-4xl">
          {step === 0 && (
            <Choice
              hideLabel
              label={q}
              options={o.projectTypes}
              value={a.projectType}
              onChange={(v) => set({ projectType: v })}
            />
          )}
          {step === 1 && (
            <Choice
              hideLabel
              label={q}
              options={o.propertyTypes}
              value={a.propertyType}
              onChange={(v) => set({ propertyType: v })}
            />
          )}
          {step === 2 && (
            <Field label="City">
              {(p) => (
                <input
                  {...p}
                  value={a.city}
                  maxLength={80}
                  autoComplete="address-level2"
                  onChange={(e) => set({ city: e.target.value })}
                />
              )}
            </Field>
          )}
          {step === 3 && (
            <div className="space-y-10">
              <Field label="Area in sq ft" optional hint="A rough figure is fine.">
                {(p) => (
                  <input
                    {...p}
                    inputMode="numeric"
                    value={a.area}
                    maxLength={12}
                    onChange={(e) => set({ area: e.target.value })}
                  />
                )}
              </Field>
              <Choice
                label="Rooms involved"
                options={b.rooms}
                value={a.brief.rooms}
                onChange={(v) => setB({ rooms: v })}
              />
            </div>
          )}
          {step === 4 && (
            <MultiChoice
              hideLabel
              label={q}
              hint="Choose as many as apply."
              options={b.scopes}
              value={a.brief.scope}
              onChange={(scope) => setB({ scope })}
            />
          )}
          {step === 5 && (
            <fieldset>
              <legend className="text-muted-foreground">Choose one or two.</legend>
              <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-3">
                {b.styles.map((s) => {
                  const on = a.brief.styles.includes(s.title);
                  return (
                    <label
                      key={s.title}
                      className={`cursor-pointer border p-2 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-bronze ${on ? "border-primary" : "border-transparent hover:border-input"}`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={on}
                        onChange={() =>
                          setB({
                            styles: on
                              ? a.brief.styles.filter((x) => x !== s.title)
                              : [...a.brief.styles, s.title],
                          })
                        }
                      />
                      <Img
                        src={imageSrc(s.image)}
                        alt=""
                        sizes="(min-width: 64rem) 20vw, 45vw"
                        className="aspect-[4/3] w-full object-cover"
                      />
                      <span className="mt-3 flex items-baseline justify-between gap-2 px-1">
                        <span className="font-serif text-xl md:text-2xl">{s.title}</span>
                        {on && <span className="text-xs text-bronze">Chosen</span>}
                      </span>
                      <span className="block px-1 pb-1 text-sm text-muted-foreground">
                        {s.body}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}
          {step === 6 && (
            <MultiChoice
              hideLabel
              label={q}
              hint="Pick the three or four that matter."
              options={b.priorities}
              value={a.brief.priorities}
              onChange={(priorities) => setB({ priorities })}
            />
          )}
          {step === 7 && (
            <Choice
              hideLabel
              label={q}
              options={d["site.estimator"].finishes}
              value={a.brief.finish}
              onChange={(finish) => setB({ finish })}
            />
          )}
          {step === 8 && (
            <Choice
              hideLabel
              label={q}
              options={o.budgets}
              value={a.budget}
              onChange={(v) => set({ budget: v })}
            />
          )}
          {step === 9 && (
            <Choice
              hideLabel
              label={q}
              options={o.timelines}
              value={a.timeline}
              onChange={(v) => set({ timeline: v })}
            />
          )}
          {error && (
            <p role="alert" className="mt-5 text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
        <div className="mt-12 flex max-w-4xl items-center justify-between">
          <button type="button" className={quietBtn} onClick={() => setStep(step - 1)}>
            Back
          </button>
          <button type="submit" className={primaryBtn}>
            {step === QUESTIONS.length - 1 ? "See my brief" : "Continue"}
          </button>
        </div>
      </form>
    </section>
  );
}

function Result({
  a,
  consentText,
  onEdit,
}: {
  a: Draft;
  consentText: string;
  onEdit: (step: number) => void;
}) {
  const f = useEnquiry("brief", "/brief");
  const { saved } = useSavedBoards();
  const [contact, setContact] = useState({ ...emptyContact, city: a.city });
  const [consent, setConsent] = useState(false);
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const notes = briefNotes(a, a.brief);
  const rows: [string, string, number][] = [
    ["Project", a.projectType, 0],
    ["Property", a.propertyType, 1],
    ["City", a.city, 2],
    ["Area", a.area && `${a.area} sq ft`, 3],
    [BRIEF_LABELS.rooms, a.brief.rooms, 3],
    [BRIEF_LABELS.scope, a.brief.scope.join(", "), 4],
    [BRIEF_LABELS.styles, a.brief.styles.join(", "), 5],
    [BRIEF_LABELS.priorities, a.brief.priorities.join(", "), 6],
    [BRIEF_LABELS.finish, a.brief.finish, 7],
    ["Budget", a.budget, 8],
    ["Timeline", a.timeline, 9],
  ];
  if (f.sent)
    return (
      <section className="container-lux min-h-[80svh] pb-28 pt-40">
        <SentPanel
          sent={f.sent}
          onRetry={f.retryFiles}
          title="Your brief is with us."
          text="Someone from the team will read it before replying, so you won't have to explain it twice."
        >
          <CtaLink to="/consultation" variant="ghost" className="mt-10">
            Request a consultation
          </CtaLink>
        </SentPanel>
      </section>
    );
  return (
    <div className="container-lux grid gap-16 pb-28 pt-36 lg:grid-cols-12">
      <article className="lg:col-span-7">
        <h1 className="text-5xl md:text-7xl">Your brief</h1>
        <p className="mt-8 font-serif text-2xl leading-snug md:text-3xl">
          {briefSummary(a, a.brief)}
        </p>
        <dl className="mt-10 border-t border-border">
          {rows.map(([k, v, s]) => (
            <div
              key={k}
              className="grid grid-cols-[8rem_1fr_auto] items-baseline gap-4 border-b border-border py-3"
            >
              <dt className="text-sm text-muted-foreground">{k}</dt>
              <dd>{v || "Not answered"}</dd>
              <dd className="no-print">
                <button
                  type="button"
                  onClick={() => onEdit(s)}
                  aria-label={`Change ${k.toLowerCase()}`}
                  className="text-sm underline underline-offset-4 hover:text-bronze"
                >
                  Change
                </button>
              </dd>
            </div>
          ))}
        </dl>
        {notes.length > 0 && (
          <>
            <h2 className="mt-12 text-3xl">Before the first meeting</h2>
            <ul className="mt-5 list-disc space-y-2 pl-5 leading-relaxed text-muted-foreground">
              {notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </>
        )}
        <button
          type="button"
          onClick={() => window.print()}
          className={`${quietBtn} no-print mt-10`}
        >
          Print or save as PDF
        </button>
      </article>
      <form
        noValidate
        className="no-print space-y-9 lg:col-span-4 lg:col-start-9"
        onSubmit={(e) => {
          e.preventDefault();
          void f.send(
            {
              ...contact,
              projectType: a.projectType,
              propertyType: a.propertyType,
              area: a.area,
              budget: a.budget,
              timeline: a.timeline,
              description,
              brief: {
                ...EMPTY_BRIEF,
                ...a.brief,
                inspiration: saved.length ? [`/inspiration?boards=${saved.join(",")}`] : [],
              },
            },
            consent,
            files,
          );
        }}
      >
        {f.trap}
        <div>
          <h2 className="text-4xl">Send it to us</h2>
          <p className="mt-3 text-muted-foreground">
            {saved.length ? (
              `Your ${saved.length} saved ${saved.length === 1 ? "board goes" : "boards go"} with it.`
            ) : (
              <>
                You can also save boards in the{" "}
                <Link to="/inspiration" className="underline underline-offset-4">
                  inspiration studio
                </Link>{" "}
                and they will go with it.
              </>
            )}
          </p>
        </div>
        <ContactFields value={contact} onChange={setContact} errors={f.errors} />
        <Field label="Anything to add" optional error={f.errors.description}>
          {(p) => (
            <textarea
              {...p}
              rows={3}
              maxLength={4000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          )}
        </Field>
        <FilesField files={files} onChange={setFiles} />
        <Consent
          text={consentText}
          checked={consent}
          onChange={setConsent}
          error={consent ? undefined : f.errors.consent}
        />
        <FormMessage>{f.message}</FormMessage>
        <SubmitButton sending={f.status === "sending"}>Send my brief</SubmitButton>
      </form>
    </div>
  );
}
