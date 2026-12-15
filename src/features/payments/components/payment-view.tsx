import { CircleAlert, CircleCheck, Hourglass, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getShopInfo } from "@/features/shop-status/queries";
import type { OrderView } from "@/features/tracking/view";
import { getBankDetails } from "../queries";
import { paymentState, showsBankDetails, type PaymentState } from "../state";
import { BankDetailsCard } from "./bank-details-card";
import { PaymentSummary } from "./payment-summary";
import { SlipUploadForm } from "./slip-upload-form";

const icons: Record<Exclude<PaymentState, "upload">, LucideIcon> = {
  feePending: Hourglass,
  received: CircleCheck,
  paid: CircleCheck,
  cod: CircleCheck,
  notYet: CircleAlert,
  closed: CircleAlert,
};

/** Bank transfer – Upload slip – Light.png, plus the states where no slip is wanted. */
export async function PaymentView({ order }: { order: OrderView }) {
  const state = paymentState(order);
  const [t, tTrack, bank, shop] = await Promise.all([
    getTranslations("payment"),
    getTranslations("tracking"),
    showsBankDetails(state) ? getBankDetails() : null,
    getShopInfo(),
  ]);
  const rejected = order.payment?.status === "rejected" ? order.payment.rejectReason : null;

  return (
    <div className="flex flex-col gap-6">
      <PaymentSummary order={order} feeHint={shop.courierFeeHint} />
      {state === "upload" && rejected && (
        <p
          role="alert"
          className="flex items-start gap-3 rounded-2xl bg-danger-soft p-4 text-body text-danger"
        >
          <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          <span>{tTrack("slipRejected", { reason: rejected })}</span>
        </p>
      )}
      {showsBankDetails(state) && <BankDetailsCard bank={bank} code={order.code} />}
      {state === "upload" ? (
        <SlipUploadForm code={order.code} />
      ) : (
        <StateCard state={state} code={order.code} title={t(`states.${state}.title`)}>
          {t(`states.${state}.body`)}
        </StateCard>
      )}
    </div>
  );
}

async function StateCard({
  state,
  code,
  title,
  children,
}: {
  state: Exclude<PaymentState, "upload">;
  code: string;
  title: string;
  children: React.ReactNode;
}) {
  const t = await getTranslations("payment");
  const Icon = icons[state];
  return (
    <Card role="status" data-payment-state={state} className="flex flex-col gap-4 p-5">
      <div className="flex items-start gap-3">
        <Icon aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-accent" />
        <div className="flex flex-col gap-1">
          <h2 className="text-h3 text-text-primary">{title}</h2>
          <p className="text-body-lg text-text-secondary">{children}</p>
        </div>
      </div>
      <Link href={`/track/${code}`} className={buttonVariants({ block: true })}>
        {t("trackOrder")}
      </Link>
      <WhatsAppButton message={t("chatMessage", { code })} block>
        {t("chat")}
      </WhatsAppButton>
    </Card>
  );
}
