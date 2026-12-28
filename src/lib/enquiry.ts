/**
 * Enquiry form model and validation, shared by the Start a Project form (step
 * validation) and the server (authoritative validation in leads.service).
 * Submission goes through the `submitEnquiry` server function (src/functions/public.ts).
 */
import { z } from "zod";
import { briefSchema } from "./brief";

export type Enquiry = {
  name: string;
  email: string;
  phone: string;
  city: string;
  projectType: string;
  propertyType: string;
  area: string;
  budget: string;
  timeline: string;
  description: string;
};

export const emptyEnquiry: Enquiry = {
  name: "",
  email: "",
  phone: "",
  city: "",
  projectType: "",
  propertyType: "",
  area: "",
  budget: "",
  timeline: "",
  description: "",
};

export const enquirySteps: { title: string; fields: (keyof Enquiry)[] }[] = [
  { title: "About you", fields: ["name", "email", "phone", "city"] },
  { title: "The project", fields: ["projectType", "propertyType", "area"] },
  { title: "Budget & timing", fields: ["budget", "timeline"] },
  { title: "Your vision", fields: ["description"] },
];

export type Errors = Partial<Record<keyof Enquiry | "consent" | "consultation", string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const phoneDigits = (v: string) => v.replace(/[^\d]/g, "");

export function validateStep(step: number, d: Enquiry): Errors {
  const e: Errors = {};
  const fields = enquirySteps[step]?.fields ?? [];
  for (const f of fields) {
    const v = d[f].trim();
    if (f === "name" && v.length < 2) e.name = "Please enter your name.";
    if (f === "email" && !EMAIL.test(v)) e.email = "Please enter a valid email address.";
    if (f === "phone" && (phoneDigits(v).length < 7 || phoneDigits(v).length > 15))
      e.phone = "Please enter a valid phone number.";
    if (f === "city" && !v) e.city = "Please tell us the city.";
    if (f === "projectType" && !v) e.projectType = "Please choose a project type.";
    if (f === "propertyType" && !v) e.propertyType = "Please choose a property type.";
    if (f === "area" && v && !/^\d{1,7}$/.test(v.replace(/[,\s]/g, "")))
      e.area = "Please enter the area as a number of square feet.";
    if (f === "budget" && !v) e.budget = "Please choose a budget range.";
    if (f === "timeline" && !v) e.timeline = "Please choose a timeline.";
    if (f === "description" && v.length < 20)
      e.description = "Please share a little more (at least 20 characters).";
  }
  return e;
}

export const ENQUIRY_KINDS = [
  "enquiry",
  "consultation",
  "brief",
  "estimate",
  "proposal",
  "partner",
] as const;
export type EnquiryKind = (typeof ENQUIRY_KINDS)[number];
export const KIND_LABEL: Record<EnquiryKind, string> = {
  enquiry: "Enquiry",
  consultation: "Consultation request",
  brief: "Design brief",
  estimate: "Estimate request",
  proposal: "Proposal request",
  partner: "Partnership enquiry",
};
export const CONTACT_PREFERENCES = ["Phone call", "WhatsApp", "Email"] as const;
export const MEETING_MODE_LABEL = {
  studio: "At a VYORA meeting place",
  site: "At the property",
  video: "Video call",
  phone: "Phone call",
} as const;

/** What each form must collect. Anything not listed may be left empty. */
const REQUIRED: Record<
  EnquiryKind,
  ("projectType" | "propertyType" | "budget" | "timeline" | "description")[]
> = {
  enquiry: ["projectType", "propertyType", "budget", "timeline", "description"],
  proposal: ["projectType", "propertyType", "budget", "timeline", "description"],
  brief: ["projectType", "propertyType", "budget", "timeline"],
  consultation: ["projectType"],
  estimate: ["propertyType"],
  partner: ["description"],
};
const REQUIRED_MESSAGE = {
  projectType: "Please choose a project type.",
  propertyType: "Please choose a property type.",
  budget: "Please choose a budget range.",
  timeline: "Please choose a timeline.",
  description: "Please share a little more (at least 20 characters).",
};

export const consultationRequest = z.object({
  mode: z.enum(["studio", "site", "video", "phone"]),
  preferredDates: z
    .array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
    .min(1, "Please choose at least one date.")
    .max(3),
  timeWindow: z.string().trim().max(60).default(""),
  location: z.string().trim().max(200).default(""),
});

/** Server-side schema. Choice fields are additionally checked against the configured options. */
export const enquirySubmission = z
  .object({
    name: z.string().trim().min(2, "Please enter your name.").max(120),
    email: z.string().trim().max(200).regex(EMAIL, "Please enter a valid email address."),
    phone: z
      .string()
      .trim()
      .max(30)
      .refine(
        (v) =>
          /^[+\d\s()\-.]+$/.test(v) && phoneDigits(v).length >= 7 && phoneDigits(v).length <= 15,
        "Please enter a valid phone number.",
      ),
    city: z.string().trim().min(1, "Please tell us the city.").max(80),
    projectType: z.string().trim().max(80).default(""),
    propertyType: z.string().trim().max(80).default(""),
    area: z
      .string()
      .trim()
      .max(20)
      .default("")
      .refine(
        (v) => !v || /^\d{1,7}$/.test(v.replace(/[,\s]/g, "")),
        "Please enter the area as a number of square feet.",
      ),
    budget: z.string().trim().max(80).default(""),
    timeline: z.string().trim().max(80).default(""),
    description: z.string().trim().max(4000).default(""),
    kind: z.enum(ENQUIRY_KINDS).default("enquiry"),
    /** Made in the browser once per form, so a double click or retry cannot create two leads. */
    submissionId: z.string().uuid().optional(),
    contactPreference: z.union([z.literal(""), z.enum(CONTACT_PREFERENCES)]).default(""),
    brief: briefSchema.optional(),
    consultation: consultationRequest.optional(),
    consent: z.literal(true, { message: "Please confirm we may use your details to respond." }),
    /** Honeypot: real visitors never see or fill this. */
    website: z.string().max(200).optional().default(""),
    /** ms since the form was opened; very fast submissions are treated as automated. */
    elapsedMs: z.coerce.number().int().min(0).max(86_400_000).optional(),
    sourcePath: z.string().max(200).optional().default("/contact"),
  })
  .superRefine(
    (d, ctx) => {
      // Runs even when another field is invalid, so any value here may still be missing.
      for (const f of REQUIRED[d.kind] ?? [])
        if (String(d[f] ?? "").trim().length < (f === "description" ? 20 : 1))
          ctx.addIssue({ code: "custom", path: [f], message: REQUIRED_MESSAGE[f] });
      if (d.kind === "consultation" && !d.consultation)
        ctx.addIssue({
          code: "custom",
          path: ["consultation"],
          message: "Please choose how and when to meet.",
        });
    },
    // Report missing answers together with any other problem, not one round later.
    { when: (p) => typeof p.value === "object" && p.value !== null },
  );
export type EnquirySubmission = z.input<typeof enquirySubmission>;

export type EnquiryResult =
  | {
      ok: true;
      reference: string;
      /** Lets this visitor attach files to the enquiry for a short time. */
      uploadToken?: string;
    }
  | { ok: false; message: string; fieldErrors?: Errors };
