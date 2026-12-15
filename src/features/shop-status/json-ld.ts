import { absoluteUrl } from "@/lib/seo";
import type { ShopInfo } from "./types";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const BUSINESS_ID = absoluteUrl("/#business");

/**
 * Plan §13 LocalBusiness (as `Store`) for home and contact: NAP, weekly hours grouped by
 * identical times, and upcoming closures as special hours (00:00–00:00 = closed that day).
 * No geo/sameAs yet: the shop's coordinates and social links are not stored (docs/issues/002).
 */
export function localBusinessJsonLd(info: ShopInfo) {
  const groups = new Map<string, { opens: string; closes: string; days: string[] }>();
  for (const day of info.hours) {
    if (day.isClosed || !day.opens || !day.closes) continue;
    const key = `${day.opens}-${day.closes}`;
    const group = groups.get(key) ?? { opens: day.opens, closes: day.closes, days: [] };
    group.days.push(DAYS[day.weekday]);
    groups.set(key, group);
  }

  return {
    "@context": "https://schema.org",
    "@type": "Store",
    "@id": BUSINESS_ID,
    name: info.name,
    url: absoluteUrl("/"),
    ...(info.phone && { telephone: info.phone }),
    ...(info.email && { email: info.email }),
    address: {
      "@type": "PostalAddress",
      ...(info.address && { streetAddress: info.address }),
      addressLocality: "Avissawella",
      addressRegion: "Western Province",
      addressCountry: "LK",
    },
    openingHoursSpecification: [...groups.values()].map((group) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: group.days,
      opens: group.opens,
      closes: group.closes,
    })),
    specialOpeningHoursSpecification: info.upcomingClosures.map((closure) => ({
      "@type": "OpeningHoursSpecification",
      validFrom: closure.date,
      validThrough: closure.date,
      opens: "00:00",
      closes: "00:00",
    })),
  };
}
