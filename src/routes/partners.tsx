import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { getToolData } from "@/functions/public";
import { EMPTY_BRIEF } from "@/lib/brief";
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
import { PageHero } from "@/components/site/PageHero";
import { PageError } from "@/components/site/States";

export const Route = createFileRoute("/partners")({
  loader: () => getToolData(),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.["page.partners"].seoTitle ?? "Work with VYORA",
      description: loaderData?.["page.partners"].seoDescription ?? "",
      path: "/partners",
      matches,
      image: loaderData?.["page.partners"].heroImage,
    }),
  errorComponent: PageError,
  component: Partners,
});

function Partners() {
  const d = Route.useLoaderData();
  const c = d["page.partners"];
  const f = useEnquiry("partner", "/partners");
  const [contact, setContact] = useState(emptyContact);
  const [partnerType, setPartnerType] = useState("");
  const [company, setCompany] = useState("");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [consent, setConsent] = useState(false);
  return (
    <>
      <PageHero
        title={
          <>
            {c.heroTitle1}
            <br />
            <em>{c.heroTitle2}</em>
          </>
        }
        intro={c.heroIntro}
        image={imageSrc(c.heroImage, "facade")}
        alt={c.heroAlt}
      />
      <div className="container-lux grid gap-16 py-20 md:py-32 lg:grid-cols-12">
        <dl className="space-y-10 lg:col-span-5">
          {c.types.map((t) => (
            <div key={t.title} className="border-t border-foreground/30 pt-5">
              <dt className="font-serif text-3xl">{t.title}</dt>
              <dd className="mt-2 max-w-md leading-relaxed text-muted-foreground">{t.body}</dd>
            </div>
          ))}
        </dl>
        <div className="lg:col-span-6 lg:col-start-7">
          {f.sent ? (
            <SentPanel
              sent={f.sent}
              onRetry={f.retryFiles}
              title="Thank you."
              text="We read every note from people who make and build. If there is a fit, we will write back."
            />
          ) : (
            <form
              noValidate
              className="space-y-9"
              onSubmit={(e) => {
                e.preventDefault();
                void f.send(
                  { ...contact, description, brief: { ...EMPTY_BRIEF, partnerType, company } },
                  consent,
                  files,
                );
              }}
            >
              {f.trap}
              <h2 className="text-4xl md:text-5xl">{c.formTitle}</h2>
              <Choice
                label="You are"
                options={d["site.brief"].partnerTypes}
                value={partnerType}
                onChange={setPartnerType}
              />
              <Field label="Company or practice" optional>
                {(p) => (
                  <input
                    {...p}
                    value={company}
                    maxLength={120}
                    autoComplete="organization"
                    onChange={(e) => setCompany(e.target.value)}
                  />
                )}
              </Field>
              <Field label="What would you like to do together?" error={f.errors.description}>
                {(p) => (
                  <textarea
                    {...p}
                    rows={5}
                    value={description}
                    maxLength={4000}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                )}
              </Field>
              <FilesField files={files} onChange={setFiles} />
              <ContactFields value={contact} onChange={setContact} errors={f.errors} />
              <Consent
                text={d["page.contact"].consentText}
                checked={consent}
                onChange={setConsent}
                error={consent ? undefined : f.errors.consent}
              />
              <FormMessage>{f.message}</FormMessage>
              <SubmitButton sending={f.status === "sending"}>Send</SubmitButton>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
