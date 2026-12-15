"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { Countdown } from "./countdown";

type OfferBarProps = {
  offerId: string;
  /** Already formatted, e.g. "20% OFF". */
  badge: string;
  title: string;
  /** Null for an open-ended offer: no countdown. */
  endsAt: string | null;
};

const DISMISS_EVENT = "up:offer-dismissed";
const storageKey = (offerId: string) => `up_offer_dismissed:${offerId}`;
// Fallback for when sessionStorage is blocked (private mode, disabled site data).
const dismissedThisLoad = new Set<string>();

function readDismissed(offerId: string) {
  if (dismissedThisLoad.has(offerId)) return true;
  try {
    return sessionStorage.getItem(storageKey(offerId)) === "1";
  } catch {
    return false;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(DISMISS_EVENT, onChange);
  return () => window.removeEventListener(DISMISS_EVENT, onChange);
}

/** Countdown banner for the soonest-ending `show_banner` offer. Dismissal lasts for the tab session. */
export function OfferBar({ offerId, badge, title, endsAt }: OfferBarProps) {
  const t = useTranslations("offers");
  const dismissed = useSyncExternalStore(
    subscribe,
    () => readDismissed(offerId),
    () => false,
  );

  if (dismissed) return null;

  const dismiss = () => {
    dismissedThisLoad.add(offerId);
    try {
      sessionStorage.setItem(storageKey(offerId), "1");
    } catch {
      // Storage blocked: the in-memory set hides it until the next page load.
    }
    window.dispatchEvent(new Event(DISMISS_EVENT));
  };

  return (
    <section aria-label={t("bar")} className="bg-offer-bg text-offer-text">
      <div className="mx-auto flex w-full max-w-[1200px] items-center gap-3 py-2 pr-1 pl-4">
        <span className="shrink-0 rounded-md bg-offer-badge px-2 py-1 text-caption text-on-offer-badge">
          {badge}
        </span>
        <div className="flex min-w-0 flex-1 flex-col md:flex-row md:items-center md:gap-3">
          <p className="truncate text-body font-medium">{title}</p>
          {endsAt && (
            <p className="text-small">
              {t("endsIn")} <Countdown endsAt={endsAt} />
            </p>
          )}
        </div>
        <button
          type="button"
          aria-label={t("dismiss")}
          onClick={dismiss}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-offer-text/10"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>
    </section>
  );
}
