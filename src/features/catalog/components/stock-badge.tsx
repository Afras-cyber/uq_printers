import { CircleCheck, CircleX, TriangleAlert } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import type { StockState } from "@/components/shared/product-card";

/** Product page stock status: text + icon, never colour alone. */
export async function StockBadge({ stock }: { stock: StockState }) {
  const t = await getTranslations();
  if (stock.state === "out") {
    return (
      <Badge variant="danger" icon={<CircleX />} className="px-3 py-1.5">
        {t("catalog.outOfStock")}
      </Badge>
    );
  }
  if (stock.state === "low") {
    return (
      <Badge variant="warning" icon={<TriangleAlert />} className="px-3 py-1.5">
        {t("catalog.lowStock", { count: stock.qty })}
      </Badge>
    );
  }
  return (
    <Badge variant="success" icon={<CircleCheck />} className="px-3 py-1.5">
      {t("product.inStock")}
    </Badge>
  );
}
