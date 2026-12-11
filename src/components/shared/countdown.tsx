"use client";

import { useTranslations } from "next-intl";
import { useNow } from "@/hooks/use-now";
import { countdownParts } from "@/lib/countdown";

type CountdownProps = {
  /** ISO timestamp from the server; the server re-checks the window when an order is placed. */
  endsAt: string;
  className?: string;
};

// The ticking text is not live (a minute-by-minute announcement is noise); only the
// "offer has ended" change goes to the polite status region.
export function Countdown({ endsAt, className }: CountdownProps) {
  const t = useTranslations("offers");
  const now = useNow();
  const parts = now === null ? null : countdownParts(endsAt, now);
  const ended = now !== null && parts === null;

  return (
    <>
      <time dateTime={endsAt} className={className}>
        {parts ? t("countdown", parts) : ended ? t("ended") : t("countdownPending")}
      </time>
      <span role="status" className="sr-only">
        {ended ? t("ended") : ""}
      </span>
    </>
  );
}
