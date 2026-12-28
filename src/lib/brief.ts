/** Structured answers attached to a lead by the design brief, estimator, studio and partner forms. */
import { z } from "zod";

const short = z.string().trim().max(120).default("");
const list = z.array(z.string().trim().min(1).max(120)).max(24).default([]);

export const briefSchema = z.object({
  styles: list,
  rooms: short,
  scope: list,
  finish: short,
  /** Boards and references the visitor saved in the inspiration studio (paths or https links). */
  inspiration: z.array(z.string().trim().min(1).max(400)).max(12).default([]),
  priorities: list,
  company: short,
  partnerType: short,
  /** Range shown by the estimator, exactly as the visitor saw it. */
  estimate: z.string().trim().max(200).default(""),
});
export type LeadBrief = z.output<typeof briefSchema>;
export const EMPTY_BRIEF: LeadBrief = briefSchema.parse({});

export const BRIEF_LABELS: Record<keyof LeadBrief, string> = {
  styles: "Preferred styles",
  rooms: "Rooms",
  scope: "Scope of work",
  finish: "Finish level",
  inspiration: "Inspiration",
  priorities: "Priorities",
  company: "Company",
  partnerType: "Partnership",
  estimate: "Indicative range shown",
};

/** Non-empty brief answers as label/value rows (admin, emails, confirmation page). */
export function briefRows(b: LeadBrief | null | undefined): { label: string; value: string }[] {
  if (!b) return [];
  return (Object.keys(BRIEF_LABELS) as (keyof LeadBrief)[]).flatMap((k) => {
    const v = b[k];
    const value = Array.isArray(v) ? v.join(", ") : v;
    return value ? [{ label: BRIEF_LABELS[k], value }] : [];
  });
}

export type BriefAnswers = {
  projectType: string;
  propertyType: string;
  city: string;
  area: string;
  budget: string;
  timeline: string;
};

/** One plain paragraph built only from what the visitor chose. */
export function briefSummary(a: BriefAnswers, b: LeadBrief): string {
  const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
  const join = (l: string[]) =>
    l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`;
  const out: string[] = [];
  const place = [
    a.propertyType && lower(a.propertyType),
    a.city && `in ${a.city}`,
    a.area && `of about ${Number(a.area.replace(/[,\\s]/g, "")).toLocaleString("en-IN")} sq ft`,
  ].filter(Boolean);
  if (place.length) out.push(`The project: ${place.join(" ")}.`);
  if (b.rooms) out.push(`It covers ${lower(b.rooms)}.`);
  if (b.scope.length) out.push(`The scope is ${join(b.scope.map(lower))}.`);
  if (b.styles.length)
    out.push(
      `The look leans towards ${join(b.styles.map(lower))}${b.finish ? `, at a ${lower(b.finish)} finish` : ""}.`,
    );
  else if (b.finish) out.push(`The finish level is ${lower(b.finish)}.`);
  if (b.priorities.length) out.push(`What matters most: ${join(b.priorities.map(lower))}.`);
  if (a.budget)
    out.push(
      a.budget.startsWith("Prefer")
        ? "The budget is still open."
        : `The budget is ${lower(a.budget)}.`,
    );
  if (a.timeline)
    out.push(
      a.timeline.startsWith("Exploring")
        ? "There is no fixed date yet."
        : `The hoped-for timeline is ${lower(a.timeline)}.`,
    );
  return out.join(" ");
}

/** Points to raise at a first meeting. Each one appears only because of a specific answer. */
export function briefNotes(a: BriefAnswers, b: LeadBrief): string[] {
  const has = (p: string) => b.priorities.includes(p);
  const flat = /apartment|penthouse/i.test(a.propertyType);
  const office = /office/i.test(a.propertyType) || /workplace/i.test(a.projectType);
  const n: string[] = [];
  if (flat)
    n.push("Ask your building for its fit-out rules: working hours, lift use and deposits.");
  if (office) n.push("Have your lease dates and the landlord's fit-out guide to hand.");
  if (/villa|independent house/i.test(a.propertyType))
    n.push(
      "If a structural or facade change is possible, a registered architect needs to be involved early.",
    );
  if (
    /within 3/i.test(a.timeline) &&
    (b.scope.includes("Full design and build") || b.scope.length > 3)
  )
    n.push("Your timeline is short for this scope. We should talk about phasing.");
  if (a.budget.startsWith("Prefer")) n.push("Agree a budget range before design starts.");
  if (has("Storage")) n.push("List what has to be stored, by room, before the first plan.");
  if (has("Acoustics") || has("Working from home"))
    n.push("Note where calls happen and when, so quiet rooms can be placed.");
  if (has("Children") || has("Older family members"))
    n.push("Mention ages and any mobility needs. They affect floors, edges and bathrooms.");
  if (has("A fixed move-in date")) n.push("Tell us the date and what happens if it slips.");
  if (!a.area) n.push("Find a floor plan or measure the main rooms.");
  if (b.styles.length > 2)
    n.push("You chose several directions. Bring one image from each that you would keep.");
  return n;
}
