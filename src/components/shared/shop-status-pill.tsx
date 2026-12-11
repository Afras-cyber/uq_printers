import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";

/** Compact Open/Closed pill for the TopBar; the word carries the meaning, the dot is decoration. */
export function ShopStatusPill({ isOpen }: { isOpen: boolean }) {
  const t = useTranslations("common");

  return (
    <Badge
      variant={isOpen ? "success" : "danger"}
      className="px-3 py-1.5"
      icon={
        <span className={cn("block size-2 rounded-full", isOpen ? "bg-success" : "bg-danger")} />
      }
    >
      {isOpen ? t("open") : t("closed")}
    </Badge>
  );
}
