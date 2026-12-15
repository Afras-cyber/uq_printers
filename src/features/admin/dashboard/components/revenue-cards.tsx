import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/card";
import { formatLKR } from "@/lib/money";
import type { RevenueTotal } from "../metrics";

/** Owner and manager only (Plan §11.3 "Reports with revenue"). */
export function RevenueCards({ today, week }: { today: RevenueTotal; week: RevenueTotal }) {
  const t = useTranslations("admin.dashboard");
  const periods = [
    { key: "revenueToday", total: today },
    { key: "revenueWeek", total: week },
  ] as const;

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-h3 text-text-primary">{t("revenue")}</h2>
        <p className="text-body text-text-secondary">{t("revenueHint")}</p>
      </div>
      <dl className="grid grid-cols-2 gap-3">
        {periods.map(({ key, total }) => (
          <div key={key} className="flex flex-col gap-1 rounded-xl bg-surface-alt p-3">
            <dt className="text-body text-text-secondary">{t(key)}</dt>
            <dd className="flex flex-col">
              <span className="text-price text-text-primary tabular-nums">
                {formatLKR(total.cents, { cents: "auto" })}
              </span>
              <span className="text-body text-text-secondary">
                {t("revenueOrders", { count: total.count })}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
