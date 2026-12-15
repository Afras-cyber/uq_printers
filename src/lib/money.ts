// Money is always integer cents in LKR (100 = Rs. 1.00).

const withCents = new Intl.NumberFormat("en", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const wholeRupees = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });

type FormatOptions = {
  // "auto" drops ".00" for whole rupees (product cards: "Rs. 180"); "always" keeps it ("Rs. 180.00").
  cents?: "always" | "auto";
};

export function formatLKR(cents: number, { cents: mode = "always" }: FormatOptions = {}) {
  if (!Number.isSafeInteger(cents)) {
    throw new TypeError(`formatLKR expects integer cents, got ${cents}`);
  }
  const abs = Math.abs(cents);
  const amount =
    mode === "auto" && abs % 100 === 0
      ? wholeRupees.format(abs / 100)
      : withCents.format(abs / 100);
  return `${cents < 0 ? "-" : ""}Rs. ${amount}`;
}

// Parses a rupee amount typed by staff ("1,250.5" → 125050) without floating-point maths.
export function parseRupeesToCents(input: string): number | null {
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(input.trim().replaceAll(",", ""));
  if (!match) return null;
  const [, rupees, fraction = ""] = match;
  return Number(rupees) * 100 + Number(fraction.padEnd(2, "0"));
}
