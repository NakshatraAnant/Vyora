import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getToolData } from "@/functions/public";
import { MEETING_MODE_LABEL } from "@/lib/enquiry";
import { imageSrc } from "@/lib/media";
import { seoHead } from "@/lib/seo";
import {
  Choice,
  Consent,
  ContactFields,
  emptyContact,
  Field,
  FilesField,
  FormMessage,
  SentPanel,
  SubmitButton,
  useEnquiry,
} from "@/components/site/enquiry";
import { PageIntro } from "@/components/site/PageHero";
import { CtaLink } from "@/components/site/Primitives";
import { RevealImage } from "@/components/site/Reveal";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/consultation")({
  loader: () => getToolData(),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.["page.consultation"].seoTitle ?? "Request a consultation",
      description: loaderData?.["page.consultation"].seoDescription ?? "",
      path: "/consultation",
      matches,
      image: loaderData?.["page.consultation"].image,
    }),
  errorComponent: PageError,
  component: Consultation,
});

type Mode = keyof typeof MEETING_MODE_LABEL;
const MODES = Object.keys(MEETING_MODE_LABEL) as Mode[];
const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function Consultation() {
  const d = Route.useLoaderData();
  const c = d["page.consultation"];
  const f = useEnquiry("consultation", "/consultation");
  const [contact, setContact] = useState(emptyContact);
  const [mode, setMode] = useState<Mode | "">("");
  const [dates, setDates] = useState(["", "", ""]);
  const [timeWindow, setTimeWindow] = useState("");
  const [location, setLocation] = useState("");
  const [projectType, setProjectType] = useState("");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [consent, setConsent] = useState(false);
  // Set after load: the server's clock and time zone are not the visitor's.
  const [range, setRange] = useState<{ min: string; max: string } | null>(null);
  useEffect(() => {
    const day = 86_400_000;
    setRange({ min: iso(new Date(Date.now() + day)), max: iso(new Date(Date.now() + 90 * day)) });
  }, []);
  const [dateError, setDateError] = useState<string | null>(null);

  const submit = async () => {
    const preferredDates = [...new Set(dates.filter(Boolean))].sort();
    const outside = range && preferredDates.some((x) => x < range.min || x > range.max);
    setDateError(outside ? "Please choose dates from tomorrow to three months ahead." : null);
    if (outside) return;
    await f.send(
      {
        ...contact,
        projectType,
        description,
        ...(mode && preferredDates.length
          ? { consultation: { mode, preferredDates, timeWindow, location } }
          : {}),
      },
      consent,
      files,
    );
  };

  if (f.sent)
    return (
      <section className="container-lux min-h-[80svh] pb-28 pt-40">
        <SentPanel
          sent={f.sent}
          onRetry={f.retryFiles}
          title="We have your request."
          text={c.successText}
        >
          <CtaLink to="/brief" variant="ghost" className="mt-10">
            Write a brief before we meet
          </CtaLink>
        </SentPanel>
      </section>
    );
  return (
    <>
      <PageIntro title={c.title} intro={c.intro} />
      <div className="container-lux grid gap-14 pb-28 lg:grid-cols-12">
        <form
          noValidate
          className="space-y-12 lg:col-span-7"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {f.trap}
          <Choice
            label="How would you like to meet?"
            options={MODES.map((m) => MEETING_MODE_LABEL[m])}
            value={mode ? MEETING_MODE_LABEL[mode] : ""}
            onChange={(v) => setMode(MODES.find((m) => MEETING_MODE_LABEL[m] === v) ?? "")}
            error={mode ? undefined : f.errors.consultation}
          />
          <fieldset>
            <legend className="text-sm font-medium">Dates that suit you</legend>
            <div className="mt-2 grid gap-6 sm:grid-cols-3">
              {dates.map((v, i) => (
                <Field
                  key={i}
                  label={["First choice", "Second", "Third"][i]!}
                  optional={i > 0}
                  error={
                    i === 0
                      ? (dateError ??
                        (mode && !v ? f.errors.consultation && "Please choose a date." : undefined))
                      : undefined
                  }
                >
                  {(p) => (
                    <input
                      {...p}
                      type="date"
                      min={range?.min}
                      max={range?.max}
                      value={v}
                      onChange={(e) =>
                        setDates(dates.map((x, j) => (j === i ? e.target.value : x)))
                      }
                    />
                  )}
                </Field>
              ))}
            </div>
          </fieldset>
          <Choice
            label="Time of day"
            options={d["site.brief"].timeWindows}
            value={timeWindow}
            onChange={setTimeWindow}
          />
          {(mode === "site" || mode === "studio") && (
            <Field
              label={mode === "site" ? "Where is the property?" : "Which area suits you?"}
              optional
              hint={
                mode === "site"
                  ? "The locality is enough for now."
                  : "We will suggest a place that is convenient."
              }
            >
              {(p) => (
                <input
                  {...p}
                  value={location}
                  maxLength={200}
                  onChange={(e) => setLocation(e.target.value)}
                />
              )}
            </Field>
          )}
          <Choice
            label="What is it about?"
            options={d["site.enquiry"].projectTypes}
            value={projectType}
            onChange={setProjectType}
            error={f.errors.projectType}
          />
          <Field label="Anything we should know" optional error={f.errors.description}>
            {(p) => (
              <textarea
                {...p}
                rows={4}
                value={description}
                maxLength={4000}
                onChange={(e) => setDescription(e.target.value)}
              />
            )}
          </Field>
          <FilesField files={files} onChange={setFiles} />
          <div className="border-t border-border pt-10">
            <ContactFields value={contact} onChange={setContact} errors={f.errors} />
          </div>
          <Consent
            text={d["page.contact"].consentText}
            checked={consent}
            onChange={setConsent}
            error={consent ? undefined : f.errors.consent}
          />
          <FormMessage>{f.message}</FormMessage>
          <SubmitButton sending={f.status === "sending"}>Request the meeting</SubmitButton>
        </form>
        <aside className="lg:col-span-4 lg:col-start-9">
          <div className="lg:sticky lg:top-28">
            <RevealImage
              src={imageSrc(c.image, "atelier")}
              alt={c.imageAlt}
              sizes="(min-width: 64rem) 33vw, 100vw"
              className="aspect-[4/5]"
            />
            <dl className="mt-8 space-y-5">
              {c.expect.map((x) => (
                <div key={x.title}>
                  <dt className="font-serif text-2xl">{x.title}</dt>
                  <dd className="mt-1 text-muted-foreground">{x.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </aside>
      </div>
    </>
  );
}
