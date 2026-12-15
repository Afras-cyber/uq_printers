export const QUOTE_TABS = ["new", "sent", "accepted"] as const;
export type QuoteTab = (typeof QUOTE_TABS)[number];

export function parseQuoteTab(value: string | string[] | undefined): QuoteTab {
  const v = Array.isArray(value) ? value[0] : value;
  return QUOTE_TABS.find((tab) => tab === v) ?? "new";
}
