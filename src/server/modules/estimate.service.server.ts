/** Preliminary budget range from the rates the business approved. No matching rate, no figure. */
import { z } from "zod";
import { getBlock } from "./content.service.server";

export const estimateInput = z.object({
  propertyType: z.string().trim().min(1).max(80),
  finish: z.string().trim().min(1).max(80),
  areaSqft: z.coerce.number().int().min(50).max(1_000_000),
});

/** 1,234,567 → "₹12.3 lakh"; crore from one crore up. */
export function inr(n: number) {
  const trim = (x: number) => x.toFixed(x < 10 ? 1 : 0).replace(/\.0$/, "");
  return n >= 1e7 ? `₹${trim(n / 1e7)} crore` : `₹${trim(n / 1e5)} lakh`;
}

export async function estimate(d: z.output<typeof estimateInput>) {
  const cfg = await getBlock("site.estimator");
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const r = cfg.rates.find(
    (x) =>
      same(x.propertyType, d.propertyType) &&
      same(x.finish, d.finish) &&
      x.low > 0 &&
      x.high >= x.low,
  );
  if (!r) return { range: null, basis: "" };
  return {
    range: `${inr(r.low * d.areaSqft)} – ${inr(r.high * d.areaSqft)}`,
    basis: cfg.basis,
  };
}
