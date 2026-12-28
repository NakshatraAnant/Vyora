import type { FieldSpec } from "./fields";

export const hero = (img: string): FieldSpec[] => [
  { type: "text", key: "heroEyebrow", label: "Hero eyebrow" },
  { type: "text", key: "heroTitle1", label: "Hero title — line 1" },
  { type: "text", key: "heroTitle2", label: "Hero title — line 2 (italic)" },
  { type: "text", key: "heroIntro", label: "Hero introduction", multiline: true },
  { type: "image", key: "heroImage", label: "Hero image", help: `Default: ${img}` },
  { type: "text", key: "heroAlt", label: "Hero image alt text" },
];
export const seo: FieldSpec[] = [
  { type: "text", key: "seoTitle", label: "SEO title", max: 70 },
  { type: "text", key: "seoDescription", label: "SEO description", multiline: true, max: 170 },
];
export const titleBody: FieldSpec[] = [
  { type: "text", key: "title", label: "Title" },
  { type: "text", key: "body", label: "Text", multiline: true },
];
