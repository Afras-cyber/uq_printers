import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { OfferCard } from "@/components/shared/offer-card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { offerHref } from "../display";
import { isLive } from "../mappers";
import { getActiveOffers } from "../queries";
import { offerCopy } from "./offer-copy";

const itemClass = "w-[85%] max-w-sm shrink-0 snap-start md:w-auto md:max-w-none";
const listClass =
  "-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 lg:grid-cols-3";

/** Home "Offers & deals": live offers, soonest ending first. Dynamic (date window). */
export async function OffersStrip() {
  await connection();
  const [offers, t] = await Promise.all([getActiveOffers(), getTranslations("offers")]);
  const now = new Date();
  const live = offers.filter((offer) => isLive(offer, now)).slice(0, 6);

  if (live.length === 0) {
    return (
      <p className="rounded-2xl border border-border bg-surface p-4 text-body text-text-secondary">
        {t("none")}
      </p>
    );
  }

  return (
    <ul className={listClass}>
      {live.map((offer) => {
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

export function OffersStripSkeleton() {
  return (
    <div className={listClass}>
      {[0, 1].map((i) => (
        <Skeleton key={i} className={cn(itemClass, "h-[13rem] rounded-3xl")} />
      ))}
    </div>
  );
}
