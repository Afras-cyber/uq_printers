import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { OfferBar } from "@/components/shared/offer-bar";
import { pickBannerOffer } from "../mappers";
import { getActiveOffers } from "../queries";
import type { Offer } from "../types";
import { offerCopy } from "./offer-copy";

/**
 * Countdown bar above the TopBar for the soonest-ending banner offer. Part of the layout,
 * so a failed query hides the bar instead of failing the page.
 */
export async function LiveOfferBar() {
  await connection();
  let offers: Offer[];
  try {
    offers = await getActiveOffers();
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return null;
  }

  const offer = pickBannerOffer(offers, new Date());
  if (!offer) return null;
  const t = await getTranslations("offers");
  return (
    <OfferBar
      offerId={offer.id}
      badge={offerCopy(offer, t).badge}
      title={offer.bannerText ?? offer.title}
      endsAt={offer.endsAt}
    />
  );
}
