/** Structured project case study: shared by the schema, the admin editor and the public page. */
import { z } from "zod";

const id = z.string().uuid();
const optionalId = id.nullable().default(null);
const text = (max: number) => z.string().trim().max(max).default("");

export const caseStudySchema = z.object({
  city: text(80),
  duration: text(80),
  /** Shown publicly only when budgetAuthorised is true. */
  budgetBand: text(80),
  budgetAuthorised: z.boolean().default(false),
  scope: z.array(z.string().trim().min(1).max(160)).max(30).default([]),
  concept: text(3000),
  challenges: z
    .array(z.object({ challenge: z.string().trim().min(1).max(600), solution: text(1200) }))
    .max(10)
    .default([]),
  phases: z
    .array(z.object({ title: z.string().trim().min(1).max(120), when: text(60), body: text(800) }))
    .max(14)
    .default([]),
  /** Pairs of images for the comparison slider. */
  comparisons: z
    .array(
      z.object({
        beforeId: optionalId,
        afterId: optionalId,
        beforeLabel: text(40),
        afterLabel: text(40),
        caption: text(200),
      }),
    )
    .max(8)
    .default([]),
  floorPlanIds: z.array(id).max(12).default([]),
  materialBoard: z
    .array(
      z.object({ name: z.string().trim().min(1).max(80), use: text(160), imageId: optionalId }),
    )
    .max(16)
    .default([]),
  /** Walk-through video (mp4/webm or a YouTube/Vimeo page). */
  videoUrl: z
    .union([z.literal(""), z.string().trim().url().max(400).startsWith("https://")])
    .default(""),
});
export type CaseStudy = z.output<typeof caseStudySchema>;
export const EMPTY_CASE_STUDY: CaseStudy = {
  city: "",
  duration: "",
  budgetBand: "",
  budgetAuthorised: false,
  scope: [],
  concept: "",
  challenges: [],
  phases: [],
  comparisons: [],
  floorPlanIds: [],
  materialBoard: [],
  videoUrl: "",
};

/** Every media id a case study refers to (usage checks, bulk loading). */
export const caseStudyMediaIds = (c: CaseStudy): string[] =>
  [
    ...c.comparisons.flatMap((x) => [x.beforeId, x.afterId]),
    ...c.floorPlanIds,
    ...c.materialBoard.map((m) => m.imageId),
  ].filter((x): x is string => !!x);
