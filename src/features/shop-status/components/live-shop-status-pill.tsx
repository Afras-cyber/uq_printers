import { unstable_rethrow } from "next/navigation";
import { ShopStatusPill } from "@/components/shared/shop-status-pill";
import { Skeleton } from "@/components/ui/skeleton";
import { getShopStatus } from "../queries";

/**
 * TopBar Open/Closed pill. It sits in the layout, so a failed status call must not take the
 * page down: it logs (no customer data in QueryError) and renders nothing.
 */
export async function LiveShopStatusPill() {
  let isOpen: boolean;
  try {
    isOpen = (await getShopStatus()).isOpen;
  } catch (error) {
    // Lets Next.js' own signals (prerender postpone from connection()) through.
    unstable_rethrow(error);
    console.error(error);
    return null;
  }
  return <ShopStatusPill isOpen={isOpen} />;
}

export function ShopStatusPillSkeleton() {
  return <Skeleton className="h-7 w-20 rounded-full" />;
}
