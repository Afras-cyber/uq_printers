"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";
import { BusyOverlay } from "@/components/ui/busy-overlay";
import { Button } from "@/components/ui/button";
import { setOfferActive } from "../actions";

/** Switches an offer on or off from the list, with the screen frozen while it saves. */
export function OfferActiveToggle({
  offerId,
  isActive,
  title,
}: {
  offerId: string;
  isActive: boolean;
  title: string;
}) {
  const t = useTranslations("admin.offers.card");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <>
      <BusyOverlay open={pending} message={isActive ? t("turningOff") : t("turningOn")} />
      <Button
        type="button"
        size="sm"
        variant="secondary"
        aria-label={`${isActive ? t("turnOff") : t("turnOn")}: ${title}`}
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await setOfferActive({ offerId, isActive: !isActive });
            if (!result.ok) {
              toast.error(t("toggleFailed"));
              return;
            }
            toast.success(isActive ? t("turnedOff") : t("turnedOn"));
            router.refresh();
          })
        }
      >
        {isActive ? t("turnOff") : t("turnOn")}
      </Button>
    </>
  );
}
