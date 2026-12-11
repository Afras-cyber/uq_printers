import type { ReactNode } from "react";
import { BottomNav } from "./bottom-nav";
import { Footer } from "./footer";
import { TopBar } from "./top-bar";
import { WhatsAppFab } from "./whatsapp-fab";

// Customer shell, shared by the (public) layout and the root 404 page (which renders
// outside the route group). The OfferBar and the TopBar status pill depend on live data
// and are streamed in by S3.x (shop-status / offers features) inside <Suspense>.
export function PublicShell({ children }: { children: ReactNode }) {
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
