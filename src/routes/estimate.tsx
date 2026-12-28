import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { getEstimate, getToolData } from "@/functions/public";
import { EMPTY_BRIEF } from "@/lib/brief";
import { decodeError } from "@/lib/client-errors";
import { seoHead } from "@/lib/seo";
import {
  Choice,
  Consent,
  ContactFields,
  emptyContact,
  Field,
  FormMessage,
  MultiChoice,
  SentPanel,
  SubmitButton,
  useEnquiry,
} from "@/components/site/enquiry";
import { PageIntro } from "@/components/site/PageHero";
import { CtaLink } from "@/components/site/Primitives";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/estimate")({
  loader: () => getToolData(),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.["page.estimate"].seoTitle ?? "Project budget",
      description: loaderData?.["page.estimate"].seoDescription ?? "",
      path: "/estimate",
      matches,
    }),
  errorComponent: PageError,
  component: Estimate,
});

function Estimate() {
  const d = Route.useLoaderData();
  const c = d["page.estimate"];
  const est = d["site.estimator"];
  const o = d["site.enquiry"];
  const f = useEnquiry("estimate", "/estimate");
  const [a, setA] = useState({ propertyType: "", area: "", rooms: "", finish: "", budget: "" });
  const [scope, setScope] = useState<string[]>([]);
  const [contact, setContact] = useState(emptyContact);
  const [consent, setConsent] = useState(false);
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [result, setResult] = useState<{ range: string | null; basis: string } | null>(null);
  const set = (k: keyof typeof a) => (v: string) => {
    setA((x) => ({ ...x, [k]: v }));
    // A figure must always match the answers beside it.
    if (k !== "rooms" && k !== "budget") setResult(null);
  };
  const area = Number(a.area.replace(/[,\s]/g, ""));

  const calculate = async () => {
    const p: Record<string, string> = {};
    if (!a.propertyType) p["propertyType"] = "Please choose a property type.";
    if (!Number.isInteger(area) || area < 50 || area > 1_000_000)
      p["area"] = "Please enter the area in square feet, 50 or more.";
    if (!a.finish) p["finish"] = "Please choose a finish level.";
    setProblems(p);
    if (Object.keys(p).length) return;
    setBusy(true);
    setFailed(null);
    try {
      setResult(
        await getEstimate({
          data: { propertyType: a.propertyType, finish: a.finish, areaSqft: area },
        }),
      );
    } catch (e) {
      setFailed(decodeError(e).message);
    }
    setBusy(false);
  };

  if (f.sent)
    return (
      <section className="container-lux min-h-[80svh] pb-28 pt-40">
        <SentPanel
          sent={f.sent}
          onRetry={f.retryFiles}
          title="We have the details."
          text="Someone from the team will look at them and reply. The figure is confirmed only in a written proposal."
        >
          <CtaLink to="/consultation" variant="ghost" className="mt-10">
            Request a consultation
          </CtaLink>
        </SentPanel>
      </section>
    );
  return (
    <>
      <PageIntro title={c.title} intro={c.intro} />
      <div className="container-lux grid gap-16 pb-28 lg:grid-cols-12">
        <form
          noValidate
          className="space-y-10 lg:col-span-6"
          onSubmit={(e) => {
            e.preventDefault();
            void calculate();
          }}
        >
          <Choice
            label="Property type"
            options={o.propertyTypes}
            value={a.propertyType}
            onChange={set("propertyType")}
            error={problems["propertyType"]}
          />
          <Field label="Area in sq ft" error={problems["area"]}>
            {(p) => (
              <input
                {...p}
                inputMode="numeric"
                maxLength={12}
                value={a.area}
                onChange={(e) => set("area")(e.target.value)}
              />
            )}
          </Field>
          <MultiChoice
            label="Scope"
            options={d["site.brief"].scopes}
            value={scope}
            onChange={setScope}
          />
          <Choice
            label="Rooms"
            options={d["site.brief"].rooms}
            value={a.rooms}
            onChange={set("rooms")}
          />
          <Choice
            label="Finish level"
            options={est.finishes}
            value={a.finish}
            onChange={set("finish")}
            error={problems["finish"]}
          />
          <Choice
            label="Budget you have in mind"
            options={o.budgets}
            value={a.budget}
            onChange={set("budget")}
          />
          <FormMessage>{failed}</FormMessage>
          <SubmitButton sending={busy}>{result ? "Update" : "See where that stands"}</SubmitButton>
        </form>
        <div className="lg:col-span-5 lg:col-start-8" aria-live="polite">
          {result ? (
            <div className="border-t border-foreground/30 pt-8 lg:sticky lg:top-28">
              {result.range ? (
                <>
                  <h2 className="text-lg">Preliminary range</h2>
                  <p className="mt-3 font-serif text-5xl">{result.range}</p>
                  {result.basis && <p className="mt-4 text-muted-foreground">{result.basis}</p>}
                </>
              ) : (
                <>
                  <h2 className="text-4xl">This one needs a person.</h2>
                  <p className="mt-4 text-lg text-muted-foreground">{c.noRates}</p>
                </>
              )}
              <p className="mt-4 text-sm text-muted-foreground">{est.disclaimer}</p>
              <form
                noValidate
                className="mt-10 space-y-8"
                onSubmit={(e) => {
                  e.preventDefault();
                  void f.send(
                    {
                      ...contact,
                      propertyType: a.propertyType,
                      area: a.area,
                      budget: a.budget,
                      brief: {
                        ...EMPTY_BRIEF,
                        rooms: a.rooms,
                        finish: a.finish,
                        scope,
                        estimate: result.range ?? "",
                      },
                    },
                    consent,
                  );
                }}
              >
                {f.trap}
                <ContactFields value={contact} onChange={setContact} errors={f.errors} />
                <Consent
                  text={d["page.contact"].consentText}
                  checked={consent}
                  onChange={setConsent}
                  error={consent ? undefined : f.errors.consent}
                />
                <FormMessage>{f.message}</FormMessage>
                <SubmitButton sending={f.status === "sending"}>Send to VYORA</SubmitButton>
              </form>
            </div>
          ) : (
            <p className="border-t border-foreground/30 pt-8 text-lg text-muted-foreground">
              {est.disclaimer}
            </p>
          )}
        </div>
      </div>
    </>
  );
}
