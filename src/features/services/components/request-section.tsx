import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageSection } from "@/components/shared/page-section";
import { Skeleton } from "@/components/ui/skeleton";
import type { ServiceDetail } from "@/features/catalog/types";
import {
  QuoteRequestForm,
  type OptionKey,
} from "@/features/requests/components/quote-request-form";
import { ReloadRequestForm } from "@/features/requests/components/reload-request-form";
import { getShopInfo } from "@/features/shop-status/queries";

export type RequestKind = "quote" | "file" | "custom" | "reload";

type RequestSectionProps = {
  kind: RequestKind;
  service: ServiceDetail;
  /** Picker groups on this page, so the form reads the same URL choices. */
  optionKeys: OptionKey[];
};

/**
 * The request form where Figma shows it: quote / file / custom (`submit_quote`) or reload
 * (`place_reload`). The forms read the pickers' search params, so they render in <Suspense>.
 */
export async function RequestSection({ kind, service, optionKeys }: RequestSectionProps) {
  const [t, shop] = await Promise.all([getTranslations("services.request"), getShopInfo()]);
  const { config } = service;

  return (
    <PageSection id="request" title={t(`titles.${kind}`)}>
      <Suspense fallback={<Skeleton className="h-[38rem] rounded-2xl" />}>
        {kind === "reload" ? (
          <ReloadRequestForm
            providers={config.providers}
            amounts={[...config.presetAmountsCents.map(String), "other"]}
            minCents={shop.reloadMinCents}
            maxCents={shop.reloadMaxCents}
          />
        ) : (
          <QuoteRequestForm
            variant={kind}
            serviceSlug={service.slug}
            serviceName={service.name}
            optionKeys={optionKeys}
          />
        )}
      </Suspense>
    </PageSection>
  );
}
