/**
 * Enquiry form model and validation, shared by the Start a Project form (step
 * validation) and the server (authoritative validation in leads.service).
 * Submission goes through the `submitEnquiry` server function (src/functions/public.ts).
 */
import { z } from "zod";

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

export type Errors = Partial<Record<keyof Enquiry | "consent", string>>;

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

/** Server-side schema. Choice fields are additionally checked against the configured options. */
export const enquirySubmission = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(120),
  email: z.string().trim().max(200).regex(EMAIL, "Please enter a valid email address."),
  phone: z
    .string()
    .trim()
    .max(30)
    .refine(
      (v) => /^[+\d\s()\-.]+$/.test(v) && phoneDigits(v).length >= 7 && phoneDigits(v).length <= 15,
      "Please enter a valid phone number.",
    ),
  city: z.string().trim().min(1, "Please tell us the city.").max(80),
  projectType: z.string().trim().min(1, "Please choose a project type.").max(80),
  propertyType: z.string().trim().min(1, "Please choose a property type.").max(80),
  area: z
    .string()
    .trim()
    .max(20)
    .refine(
      (v) => !v || /^\d{1,7}$/.test(v.replace(/[,\s]/g, "")),
      "Please enter the area as a number of square feet.",
    ),
  budget: z.string().trim().min(1, "Please choose a budget range.").max(80),
  timeline: z.string().trim().min(1, "Please choose a timeline.").max(80),
  description: z
    .string()
    .trim()
    .min(20, "Please share a little more (at least 20 characters).")
    .max(4000),
  consent: z.literal(true, { message: "Please confirm we may use your details to respond." }),
  /** Honeypot: real visitors never see or fill this. */
  website: z.string().max(200).optional().default(""),
  /** ms since the form was opened; very fast submissions are treated as automated. */
  elapsedMs: z.coerce.number().int().min(0).max(86_400_000).optional(),
  sourcePath: z.string().max(200).optional().default("/contact"),
});
export type EnquirySubmission = z.input<typeof enquirySubmission>;

export type EnquiryResult =
  { ok: true; reference: string } | { ok: false; message: string; fieldErrors?: Errors };
