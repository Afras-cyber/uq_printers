import { ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

export function CartButton({ count = 0 }: { count?: number }) {
  const t = useTranslations("shell");

  return (
    <Link
      href="/cart"
      aria-label={t("cartLabel", { count })}
      className="relative inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-alt text-text-primary transition-colors hover:bg-brand-soft"
    >
      <ShoppingCart aria-hidden="true" className="size-5" />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-small font-semibold text-on-accent"
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
