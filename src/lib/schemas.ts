/** Input schemas for admin write operations (validated on the server; reused by forms). */
import { z } from "zod";
import { optionalUuid, publicationStatus, slugSchema, stringList, uuid } from "./validation";

import { caseStudySchema, EMPTY_CASE_STUDY } from "./case-study";

const seo = {
  seoTitle: z.string().trim().max(70).default(""),
  seoDescription: z.string().trim().max(170).default(""),
};

export const verticalInput = z.object({
  id: uuid.optional(),
  slug: slugSchema,
  name: z.string().trim().min(2).max(120),
  line: z.string().trim().max(300).default(""),
  body: z.string().trim().max(2000).default(""),
  routePath: z
    .string()
    .trim()
    .regex(/^\/[a-z0-9-/]*$/, "Use an internal path such as /homes"),
  availability: z.enum(["launch", "planned"]),
  imageId: optionalUuid,
  publicationStatus,
  sortOrder: z.coerce.number().int().min(0).max(10_000).default(0),
  ...seo,
});

export const serviceInput = z.object({
  id: uuid.optional(),
  slug: slugSchema,
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(3000).default(""),
  scope: stringList(),
  deliverables: stringList(),
  relatedLabels: stringList(),
  availability: z.enum(["launch", "planned"]),
  verticalId: optionalUuid,
  imageId: optionalUuid,
  relatedProjectIds: z.array(uuid).max(20).default([]),
  publicationStatus,
  sortOrder: z.coerce.number().int().min(0).max(10_000).default(0),
  ...seo,
});

export const projectInput = z.object({
  id: uuid.optional(),
  slug: slugSchema,
  title: z.string().trim().min(2).max(160),
  categoryId: optionalUuid,
  verticalId: optionalUuid,
  summary: z.string().trim().max(600).default(""),
  narrative: stringList(20),
  location: z.string().trim().max(160).default(""),
  propertyType: z.string().trim().max(120).default(""),
  areaSqft: z.coerce.number().int().min(0).max(10_000_000).nullable().default(null),
  designStyle: z.string().trim().max(120).default(""),
  palette: stringList(20),
  projectNature: z.enum(["concept", "in_progress", "completed"]),
  template: z
    .enum(["residential", "villa", "apartment", "workplace", "commercial", "bespoke"])
    .default("residential"),
  caseStudy: caseStudySchema.default(EMPTY_CASE_STUDY),
  coverId: optionalUuid,
  galleryIds: z.array(uuid).max(40).default([]),
  isFeatured: z.boolean().default(false),
  publicationStatus,
  sortOrder: z.coerce.number().int().min(0).max(10_000).default(0),
  ...seo,
});

export const materialInput = z.object({
  id: uuid.optional(),
  slug: slugSchema,
  name: z.string().trim().min(2).max(120),
  categoryId: optionalUuid,
  origin: z.string().trim().max(200).default(""),
  description: z.string().trim().max(3000).default(""),
  imageId: optionalUuid,
  specifications: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(80),
        value: z.string().trim().min(1).max(300),
      }),
    )
    .max(30)
    .default([]),
  applications: stringList(),
  finishes: stringList(),
  colours: stringList(),
  properties: stringList(),
  supplierId: optionalUuid,
  availability: z.enum(["in_library", "on_request", "discontinued"]),
  relatedProjectIds: z.array(uuid).max(20).default([]),
  publicationStatus,
  sortOrder: z.coerce.number().int().min(0).max(10_000).default(0),
});

export const supplierInput = z.object({
  id: uuid.optional(),
  name: z.string().trim().min(2).max(160),
  contactName: z.string().trim().max(120).default(""),
  email: z.union([z.literal(""), z.string().trim().email().max(200)]).default(""),
  phone: z.string().trim().max(40).default(""),
  city: z.string().trim().max(80).default(""),
  website: z.union([z.literal(""), z.string().trim().url().max(300)]).default(""),
  notes: z.string().trim().max(2000).default(""),
  isActive: z.boolean().default(true),
});

export const articleInput = z.object({
  id: uuid.optional(),
  slug: slugSchema,
  title: z.string().trim().min(2).max(200),
  categoryId: optionalUuid,
  authorId: optionalUuid,
  coverId: optionalUuid,
  excerpt: z.string().trim().max(400).default(""),
  body: z.string().max(60_000).default(""),
  readingMinutes: z.coerce.number().int().min(1).max(120).default(1),
  isFeatured: z.boolean().default(false),
  isSample: z.boolean().default(false),
  relatedIds: z.array(uuid).max(6).default([]),
  publicationStatus,
  sortOrder: z.coerce.number().int().min(0).max(10_000).default(0),
  /** ISO datetime. In the future + published = scheduled. */
  publishedAt: z.string().datetime({ offset: true }).nullable().default(null),
  ...seo,
});

export const authorInput = z.object({
  id: uuid.optional(),
  name: z.string().trim().min(2).max(120),
  roleTitle: z.string().trim().max(120).default(""),
  bio: z.string().trim().max(2000).default(""),
  avatarId: optionalUuid,
});

export const landingInput = z.object({
  id: uuid.optional(),
  slug: slugSchema,
  title: z.string().trim().min(2).max(160),
  titleAccent: z.string().trim().max(160).default(""),
  city: z.string().trim().max(80).default(""),
  verticalId: optionalUuid,
  intro: z.string().trim().max(1000).default(""),
  imageId: optionalUuid,
  sections: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(160),
        body: z.string().trim().max(4000).default(""),
      }),
    )
    .max(12)
    .default([]),
  faqs: z
    .array(
      z.object({
        question: z.string().trim().min(1).max(300),
        answer: z.string().trim().max(2000).default(""),
      }),
    )
    .max(12)
    .default([]),
  publicationStatus,
  sortOrder: z.coerce.number().int().min(0).max(10_000).default(0),
  ...seo,
});

export const termInput = z.object({
  id: uuid.optional(),
  taxonomy: z.enum(["project_category", "article_category", "material_category"]),
  label: z.string().trim().min(2).max(80),
  slug: slugSchema,
  sortOrder: z.coerce.number().int().min(0).max(10_000).default(0),
});

export type LandingInput = z.input<typeof landingInput>;
export type LandingForm = Omit<z.output<typeof landingInput>, "id"> & { id?: string };
export type VerticalInput = z.input<typeof verticalInput>;
export type ServiceInput = z.input<typeof serviceInput>;
export type ProjectInput = z.input<typeof projectInput>;
export type MaterialInput = z.input<typeof materialInput>;
export type ArticleInput = z.input<typeof articleInput>;

/** Fully-populated editor form shapes (defaults applied). */
export type ServiceForm = Omit<z.output<typeof serviceInput>, "id"> & { id?: string };
export type ProjectForm = Omit<z.output<typeof projectInput>, "id"> & { id?: string };
export type MaterialForm = Omit<z.output<typeof materialInput>, "id"> & { id?: string };
export type ArticleForm = Omit<z.output<typeof articleInput>, "id"> & { id?: string };
