import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { OfferCard } from "@/components/shared/offer-card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { offerHref } from "../display";
import { isLive } from "../mappers";
import { getActiveOffers } from "../queries";
import { offerCopy } from "./offer-copy";

const layouts = {
  // Home: horizontal scroll on phones.
  strip: {
    list: "-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 lg:grid-cols-3",
    item: "w-[85%] max-w-sm shrink-0 snap-start md:w-auto md:max-w-none",
  },
  // /offers: every offer, stacked.
  grid: { list: "grid gap-3 md:grid-cols-2 lg:grid-cols-3", item: "" },
} as const;
type Layout = keyof typeof layouts;

/** Home "Offers & deals": live offers, soonest ending first. Dynamic (date window). */
export async function OffersStrip({ layout = "strip" }: { layout?: Layout }) {
  await connection();
  const [offers, t] = await Promise.all([getActiveOffers(), getTranslations("offers")]);
  const now = new Date();
  const live = offers.filter((offer) => isLive(offer, now));
  const shown = layout === "strip" ? live.slice(0, 6) : live;
  const { list: listClass, item: itemClass } = layouts[layout];

  if (shown.length === 0) {
    return (
      <p className="rounded-2xl border border-border bg-surface p-4 text-body text-text-secondary">
        {t("none")}
      </p>
    );
  }

  return (
    <ul className={listClass}>
      {shown.map((offer) => {
        const { badge, description } = offerCopy(offer, t);
        return (
          <li key={offer.id} className={cn(itemClass, "flex")}>
            <OfferCard
              href={offerHref(offer)}
              badge={badge}
              title={offer.title}
              description={description}
              endsAt={offer.endsAt}
              className="w-full"
            />
          </li>
        );
      })}
    </ul>
  );
}

export function OffersStripSkeleton({ layout = "strip" }: { layout?: Layout }) {
  const { list: listClass, item: itemClass } = layouts[layout];
  return (
    <div className={listClass}>
      {[0, 1].map((i) => (
        <Skeleton key={i} className={cn(itemClass, "h-[13rem] rounded-3xl")} />
      ))}
    </div>
  );
}
