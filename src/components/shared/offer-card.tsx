import Link from "next/link";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";
import { cardFocusClass, stretchedLinkClass } from "./card-link";
import { Countdown } from "./countdown";

type OfferCardProps = {
  href: string;
  /** Already formatted, e.g. "20% OFF" or "FREE". */
  badge: string;
  title: string;
  description: string;
  /** Null for an open-ended offer. */
  endsAt: string | null;
  className?: string;
};

export function OfferCard({ href, badge, title, description, endsAt, className }: OfferCardProps) {
  const t = useTranslations("offers");

  return (
    <article
      className={cn(
        cardFocusClass,
        "flex flex-col gap-3 rounded-3xl bg-offer-bg p-5 text-offer-text",
        className,
      )}
    >
      <span className="w-fit rounded-md bg-offer-badge px-2 py-1 text-caption text-on-offer-badge">
        {badge}
      </span>
      <h3 className="text-h2">
        <Link href={href} className={stretchedLinkClass}>
          {title}
        </Link>
      </h3>
      <p className="text-body-lg">{description}</p>
      {/* mt-auto keeps the countdown on the bottom edge when cards in a row differ in height. */}
      <p className="mt-auto flex items-center gap-2 text-body">
        {endsAt ? (
          <>
            {t("endsIn")}
            <Countdown
              endsAt={endsAt}
              className="rounded-lg bg-offer-text px-3 py-1 text-body-lg font-medium text-offer-bg"
            />
          </>
        ) : (
          t("ongoing")
        )}
      </p>
    </article>
  );
}
