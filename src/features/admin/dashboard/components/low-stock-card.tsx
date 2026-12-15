import { CircleCheck, PackageMinus } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { LowStockItem } from "../metrics";

export function LowStockCard({ items, total }: { items: LowStockItem[]; total: number }) {
  const t = useTranslations("admin.dashboard");
  return (
    <Card className="flex flex-col gap-3 p-4">
      <h2 className="flex items-center gap-2 text-h3 text-text-primary">
        <PackageMinus aria-hidden="true" className="size-5 text-text-secondary" />
        {t("lowStock")}
      </h2>
      {total === 0 ? (
        <p className="flex items-center gap-2 text-body text-text-secondary">
          <CircleCheck aria-hidden="true" className="size-5 text-success" />
          {t("noLowStock")}
        </p>
      ) : (
        <>
          <p className="text-body text-warning">{t("lowStockCount", { count: total })}</p>
          <ul className="flex flex-col divide-y divide-border">
            {items.map((item) => (
              <li key={item.id} className="flex items-baseline justify-between gap-3 py-2">
                <span className="min-w-0 truncate text-body text-text-primary">{item.name}</span>
                <span className="shrink-0 text-body text-text-secondary tabular-nums">
                  {t("lowStockItem", { qty: item.qty, threshold: item.threshold })}
                </span>
              </li>
            ))}
          </ul>
          {total > items.length && (
            <p className="text-body text-text-secondary">
              {t("lowStockMore", { count: total - items.length })}
            </p>
          )}
          <Link
            href="/admin/products"
            className={buttonVariants({
              variant: "secondary",
              size: "sm",
              className: "self-start",
            })}
          >
            {t("lowStockAction")}
          </Link>
        </>
      )}
    </Card>
  );
}
