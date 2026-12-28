/** Contact details stay hidden on the site while they are still "[placeholders]". */
export const isReal = (v: string) => !!v.trim() && !/^\[.*\]$/.test(v.trim());

/** wa.me link for a number with country code, or null when none is configured. */
export function whatsappUrl(number: string, text = ""): string | null {
  const digits = number.replace(/\D/g, "");
  if (!isReal(number) || digits.length < 10) return null;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
