import { useTranslations } from "next-intl";
import { PageSection } from "@/components/shared/page-section";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { Card } from "@/components/ui/card";

export type RequestKind = "quote" | "file" | "custom" | "reload";

type RequestSlotProps = {
  kind: RequestKind;
  serviceName: string;
};

/**
 * Where the quote / file / reload form goes. S7.3 replaces the body with the real form
 * (submit_quote / place_reload); until then it points to the shop and WhatsApp questions.
 */
export function RequestSlot({ kind, serviceName }: RequestSlotProps) {
  const t = useTranslations("services.request");

  return (
    <PageSection id="request" title={t(`titles.${kind}`)}>
      <Card className="flex flex-col gap-4 p-4">
        <p className="text-body-lg text-text-primary">{t("soon")}</p>
        <WhatsAppButton message={t("whatsappMessage", { service: serviceName })} block>
          {t("whatsapp")}
        </WhatsAppButton>
        {kind !== "reload" && kind !== "file" && (
          <p className="text-center text-small text-text-secondary">{t("noCharge")}</p>
        )}
      </Card>
    </PageSection>
  );
}
