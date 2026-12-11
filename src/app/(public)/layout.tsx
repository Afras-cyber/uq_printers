import type { ReactNode } from "react";
import { BottomNav } from "@/components/shared/bottom-nav";
import { Footer } from "@/components/shared/footer";
import { TopBar } from "@/components/shared/top-bar";
import { WhatsAppFab } from "@/components/shared/whatsapp-fab";

// Customer shell. The OfferBar and the TopBar status pill depend on live data and are
// streamed in by S3.x (shop-status / offers features) inside <Suspense>.
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <TopBar />
      {/* Bottom padding keeps content and footer clear of the fixed mobile BottomNav. */}
      <div className="flex flex-1 flex-col pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">
        <div className="flex flex-1 flex-col">{children}</div>
        <Footer>
          <WhatsAppFab />
        </Footer>
      </div>
      <BottomNav />
    </>
  );
}
