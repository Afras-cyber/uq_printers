import { BookOpen } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { formatLKR } from "@/lib/money";
import { cardFocusClass, stretchedLinkClass } from "./card-link";

export type StockState = { state: "in" } | { state: "low"; qty: number } | { state: "out" };

type ProductCardProps = {
  href: string;
  name: string;
  image?: { src: string; alt: string };
  priceCents: number;
  compareAtCents?: number;
  /** Already formatted offer badge, e.g. "20% OFF". */
  discountBadge?: string;
  stock: StockState;
  /** Add-to-cart control; hidden when out of stock. */
  action?: ReactNode;
  className?: string;
};

export function ProductCard({
  href,
  name,
  image,
  priceCents,
  compareAtCents,
  discountBadge,
  stock,
  action,
  className,
}: ProductCardProps) {
  const t = useTranslations("catalog");
  const showCompareAt = compareAtCents !== undefined && compareAtCents > priceCents;

  return (
    <article
      className={cn(
        cardFocusClass,
        "flex flex-col overflow-hidden rounded-2xl border border-border bg-surface",
        className,
      )}
    >
      <div className="relative flex aspect-[3/2] items-center justify-center bg-surface-alt text-text-secondary">
        {image ? (
          <Image
            src={image.src}
            alt={image.alt}
            fill
            sizes="(min-width: 768px) 25vw, 50vw"
            className="object-cover"
          />
        ) : (
          <BookOpen aria-hidden="true" className="size-9" />
        )}
        {discountBadge && (
          <Badge variant="solid" className="absolute top-2 left-2">
            {discountBadge}
          </Badge>
        )}
        {stock.state === "out" && (
          <Badge variant="danger" className="absolute bottom-2 left-2">
            {t("outOfStock")}
          </Badge>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <h3 className="line-clamp-2 text-body-lg font-medium">
          <Link href={href} className={stretchedLinkClass}>
            {name}
          </Link>
        </h3>
        <p className="flex flex-wrap items-baseline gap-x-2">
          {showCompareAt && <span className="sr-only">{t("nowPrice")}</span>}
          <span className="text-price">{formatLKR(priceCents, { cents: "auto" })}</span>
          {showCompareAt && (
            <s className="text-small text-text-secondary">
              <span className="sr-only">{t("wasPrice")} </span>
              {formatLKR(compareAtCents, { cents: "auto" })}
            </s>
          )}
        </p>
        {stock.state === "low" && (
          <p className="text-small font-medium text-warning">
            {t("lowStock", { count: stock.qty })}
          </p>
        )}
        {stock.state !== "out" && action && (
          <div className="relative z-10 mt-auto pt-1">{action}</div>
        )}
      </div>
    </article>
  );
}
