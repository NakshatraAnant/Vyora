/**
 * Qualification signal (0–100). Deliberately simple and explainable: it measures how complete
 * and how near-term an enquiry is, from the visitor's own answers, so the team can order its
 * queue. It never rejects anyone, and the A/B/C score stays a human judgement.
 */
export type QualificationInput = {
  budget: string;
  timeline: string;
  areaSqft: number | null;
  description: string;
  city: string;
  servedCities: string[];
  kind: string;
  briefAnswers: number;
};
export type QualificationPart = { label: string; points: number; max: number };

export function qualify(i: QualificationInput): { total: number; parts: QualificationPart[] } {
  const undecided = /discuss|not sure|unsure/i.test(i.budget);
  const exploring = /explor/i.test(i.timeline);
  const served = i.servedCities.some((c) => i.city.toLowerCase().includes(c.toLowerCase()));
  const parts: QualificationPart[] = [
    { label: "Budget shared", points: !i.budget ? 0 : undecided ? 8 : 25, max: 25 },
    { label: "Timeline set", points: !i.timeline ? 0 : exploring ? 6 : 20, max: 20 },
    { label: "In a city we serve", points: served ? 20 : 0, max: 20 },
    { label: "Area known", points: i.areaSqft ? 10 : 0, max: 10 },
    {
      label: "Detail in the brief",
      points: Math.min(15, Math.floor(i.description.length / 20) + i.briefAnswers * 2),
      max: 15,
    },
    {
      label: "Asked to meet or for a proposal",
      points: i.kind === "consultation" || i.kind === "proposal" ? 10 : 0,
      max: 10,
    },
  ];
  return { total: parts.reduce((s, p) => s + p.points, 0), parts };
}
