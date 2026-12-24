import { BadgePercent, Megaphone, Ticket } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/cn";
import { formatInShopTime } from "@/lib/dates";
import { formatLKR } from "@/lib/money";
import { listAdminOffers, type AdminOffer } from "../queries";
import { OFFER_TABS, TIMELINE_DAYS, offerStatus, timelineBar, type OfferStatus } from "../status";
import { OfferActiveToggle } from "./offer-active-toggle";

const when = (iso: string) => formatInShopTime(iso, "d MMM yyyy, h:mm a");

/** /admin/offers: lists by status, an 8-week calendar of running and upcoming offers, coupon use. */
export async function OffersView({ tab, canEdit }: { tab: OfferStatus; canEdit: boolean }) {
  const [offers, t] = await Promise.all([listAdminOffers(), getTranslations("admin.offers")]);
  // Request-time clock: this view is rendered per request behind the staff gate.
  const now = new Date();
  const status = new Map(offers.map((offer) => [offer.id, offerStatus(offer, now)]));
  const counts = Object.fromEntries(
    OFFER_TABS.map((key) => [key, offers.filter((offer) => status.get(offer.id) === key).length]),
  ) as Record<OfferStatus, number>;
  const rows = offers.filter((offer) => status.get(offer.id) === tab);

  // Calendar strip from the start of today (Colombo) for 8 weeks.
  const from = new Date(`${formatInShopTime(now, "yyyy-MM-dd")}T00:00:00+05:30`);
  const bars = offers
    .filter((offer) => ["active", "upcoming"].includes(status.get(offer.id) ?? ""))
    .map((offer) => ({ offer, bar: timelineBar(offer, from) }))
    .filter(
      (row): row is { offer: AdminOffer; bar: NonNullable<ReturnType<typeof timelineBar>> } =>
        row.bar !== null,
    )
    .sort((a, b) => a.offer.starts_at.localeCompare(b.offer.starts_at));
  const weeks = Array.from({ length: TIMELINE_DAYS / 7 }, (_, week) =>
    formatInShopTime(new Date(from.getTime() + week * 7 * 86_400_000), "d MMM"),
  );

  const badge = (offer: AdminOffer) =>
    t("card.badge", {
      kind: offer.kind,
      value: offer.value,
      amount: formatLKR(offer.value, { cents: "auto" }),
    });

  return (
    <div className="flex flex-col gap-6">
      <section
        aria-labelledby="offers-calendar"
        className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4"
      >
        <div className="flex flex-col gap-1">
          <h2 id="offers-calendar" className="text-h3 text-text-primary">
            {t("calendar.title")}
          </h2>
          <p className="text-small text-text-secondary">{t("calendar.hint")}</p>
        </div>
        {bars.length === 0 ? (
          <p className="text-body text-text-secondary">{t("calendar.none")}</p>
        ) : (
          <div className="flex flex-col gap-2">
            <div aria-hidden="true" className="grid grid-cols-8 text-caption text-text-secondary">
              {weeks.map((week) => (
                <span key={week} className="border-l border-border pl-1">
                  {week}
                </span>
              ))}
            </div>
            <ul className="flex flex-col gap-2">
              {bars.map(({ offer, bar }) => (
                <li key={offer.id} className="relative h-9 rounded-md bg-surface-alt">
                  <Link
                    href={`/admin/offers/${offer.id}`}
                    style={{ left: `${bar.left}%`, width: `${bar.width}%` }}
                    className={cn(
                      "absolute inset-y-0 flex min-w-11 items-center overflow-hidden rounded-md px-2 text-small font-medium whitespace-nowrap",
                      status.get(offer.id) === "active"
                        ? "bg-brand text-on-brand"
                        : "border border-brand bg-brand-soft text-accent",
                    )}
                  >
                    <span className="truncate">
                      {offer.title}
                      <span className="sr-only">
                        {" "}
                        {offer.ends_at
                          ? t("card.window", {
                              start: when(offer.starts_at),
                              end: when(offer.ends_at),
                            })
                          : t("card.noEnd", { start: when(offer.starts_at) })}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <nav aria-label={t("tabsLabel")} className="-mx-4 overflow-x-auto px-4">
        <ul className="flex gap-2">
          {OFFER_TABS.map((key) => (
            <li key={key}>
              <Link
                href={key === "active" ? "/admin/offers" : `/admin/offers?tab=${key}`}
                aria-current={key === tab ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-body-lg whitespace-nowrap",
                  key === tab
                    ? "border-accent bg-brand-soft text-accent"
                    : "border-border bg-surface text-text-primary hover:bg-surface-alt",
                )}
              >
                {t(`tabs.${key}`)}
                <span className="tabular-nums">{counts[key]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border p-8 text-center">
          <BadgePercent aria-hidden="true" className="size-8 text-text-secondary" />
          <h2 className="text-h3 text-text-primary">{t(`empty.${tab}`)}</h2>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((offer) => {
            const coupon = offer.coupons.find((row) => row.is_active) ?? offer.coupons[0];
            return (
              <li
                key={offer.id}
                className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/admin/offers/${offer.id}`}
                    className="text-h3 text-text-primary hover:underline"
                  >
                    {offer.title}
                  </Link>
                  <span className="shrink-0 rounded-md bg-offer-badge px-2 py-1 text-caption text-on-offer-badge">
                    {badge(offer)}
                  </span>
                </div>
                <p className="text-body text-text-secondary">
                  {offer.ends_at
                    ? t("card.window", { start: when(offer.starts_at), end: when(offer.ends_at) })
                    : t("card.noEnd", { start: when(offer.starts_at) })}
                </p>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-body text-text-primary">
                  {offer.auto_apply || !coupon ? (
                    <span>{t("card.auto")}</span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <Ticket aria-hidden="true" className="size-4" />
                      {t("card.coupon", { code: coupon.code })}
                    </span>
                  )}
                  {offer.show_banner && (
                    <span className="inline-flex items-center gap-1.5">
                      <Megaphone aria-hidden="true" className="size-4" />
                      {t("card.banner")}
                    </span>
                  )}
                </p>
                {!offer.auto_apply && coupon && (
                  <p className="text-small text-text-secondary">
                    {t("card.uses", { uses: coupon.stats.uses })}
                    {coupon.max_uses ? ` ${t("card.limit", { max: coupon.max_uses })}` : ""} ·{" "}
                    {t("card.customers", { count: coupon.stats.customers })} ·{" "}
                    {t("card.discount", {
                      amount: formatLKR(coupon.stats.discountCents, { cents: "auto" }),
                    })}
                  </p>
                )}
                <div className="mt-auto flex flex-wrap gap-2">
                  <Link
                    href={`/admin/offers/${offer.id}`}
                    className="inline-flex min-h-11 items-center rounded-lg border border-border bg-surface px-4 text-button text-text-primary hover:bg-surface-alt"
                  >
                    {t("card.edit")}
                    <span className="sr-only">: {offer.title}</span>
                  </Link>
                  {canEdit && (
                    <OfferActiveToggle
                      offerId={offer.id}
                      isActive={offer.is_active}
                      title={offer.title}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
