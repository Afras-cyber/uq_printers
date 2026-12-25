import { unstable_rethrow } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { LiveCartButton } from "@/features/cart/components/live-cart-button";
import { LiveOfferBar } from "@/features/offers/components/live-offer-bar";
import {
  LiveShopStatusPill,
  ShopStatusPillSkeleton,
} from "@/features/shop-status/components/live-shop-status-pill";
import { getShopInfo } from "@/features/shop-status/queries";
import { BottomNav } from "./bottom-nav";
import { Footer } from "./footer";
import { TopBar } from "./top-bar";
import { WhatsAppFab } from "./whatsapp-fab";
import { WhatsAppNumberProvider } from "./whatsapp-number";

/** Cached shop info; a failed read falls back to the env number instead of failing the shell. */
async function getWhatsAppNumber(): Promise<string | null> {
  try {
    return (await getShopInfo()).whatsappNumber;
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return null;
  }
}

// Customer shell, shared by the (public) layout and the root 404 page (which renders
// outside the route group). The OfferBar and the TopBar status pill depend on the current
// time, so they stream in <Suspense> while the rest of the shell is prerendered.
export async function PublicShell({ children }: { children: ReactNode }) {
  return (
    <WhatsAppNumberProvider number={await getWhatsAppNumber()}>
      <Suspense>
        <LiveOfferBar />
      </Suspense>
      <TopBar
        cart={<LiveCartButton />}
        status={
          <Suspense fallback={<ShopStatusPillSkeleton />}>
            <LiveShopStatusPill />
          </Suspense>
        }
      />
      {/* Bottom padding keeps content and footer clear of the fixed mobile BottomNav. */}
      <div className="flex flex-1 flex-col pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">
        <div className="flex flex-1 flex-col">{children}</div>
        <Footer>
          <WhatsAppFab />
        </Footer>
      </div>
      <BottomNav />
    </WhatsAppNumberProvider>
  );
}
