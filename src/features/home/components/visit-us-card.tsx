import { CalendarX, Clock, MapPin, Phone, type LucideIcon } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { getShopInfo } from "@/features/shop-status/queries";
import { formatClockTime, formatClosedDays, formatWeekday } from "@/features/shop-status/format";
import { summarizeHours } from "@/features/shop-status/summary";
import { formatPhone } from "@/lib/phone";

function Row({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <dt className="flex shrink-0 items-center pt-0.5 text-text-secondary">
        <Icon aria-hidden="true" className="size-5" />
        <span className="sr-only">{label}</span>
      </dt>
      <dd className="text-body text-text-primary">{children}</dd>
    </div>
  );
}

export async function VisitUsCard() {
  const [info, t, format] = await Promise.all([
    getShopInfo(),
    getTranslations("home.visit"),
    getFormatter(),
  ]);
  const day = (weekday: number) => formatWeekday(format, weekday, "short");
  const time = (hhmm: string) => formatClockTime(format, hhmm);
  const { ranges, closedDays } = summarizeHours(info.hours);

  return (
    <Card className="p-4">
      <section aria-labelledby="visit-heading" className="flex flex-col gap-3">
        <h2 id="visit-heading" className="text-h3 text-text-primary">
          {t("title")}
        </h2>
        <dl className="flex flex-col gap-3">
          {info.address && (
            <Row icon={MapPin} label={t("address")}>
              {info.address}
            </Row>
          )}
          {ranges.length > 0 && (
            <Row icon={Clock} label={t("hours")}>
              {ranges.map((range) => (
                <span key={range.from} className="block">
                  {t("openRange", {
                    days:
                      range.from === range.to
                        ? day(range.from)
                        : t("dayRange", {
                            from: day(range.from),
                            to: day(range.to),
                          }),
                    opens: time(range.opens),
                    closes: time(range.closes),
                  })}
                </span>
              ))}
            </Row>
          )}
          <Row icon={CalendarX} label={t("closedDays")}>
            {closedDays.length > 0
              ? t("closedEvery", { days: formatClosedDays(format, closedDays) })
              : t("closedPoya")}
          </Row>
          {info.phone && (
            <Row icon={Phone} label={t("phone")}>
              <a
                href={`tel:${info.phone}`}
                className="-my-3 inline-flex min-h-11 items-center rounded-lg font-medium text-text-primary underline-offset-4 hover:underline"
              >
                {formatPhone(info.phone)}
              </a>
            </Row>
          )}
        </dl>
      </section>
    </Card>
  );
}
