import { CircleUserRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

const MENU_ID = "admin-account-menu";

/**
 * Desktop account menu. The native `popover` API gives light dismiss, Esc to close and focus
 * return without client JavaScript.
 */
export async function AccountMenu({
  initials,
  children,
}: {
  initials: string;
  children: ReactNode;
}) {
  const t = await getTranslations("admin.shell");
  return (
    <>
      <button
        type="button"
        popoverTarget={MENU_ID}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-body font-semibold text-accent transition-colors hover:bg-surface-alt"
      >
        {/* Initials are decoration; the accessible name is the hidden label. */}
        <span aria-hidden="true">{initials || <CircleUserRound className="size-5" />}</span>
        <span className="sr-only">{t("account")}</span>
      </button>
      <div
        id={MENU_ID}
        popover="auto"
        aria-label={t("account")}
        className="fixed inset-auto top-16 right-4 m-0 w-80 rounded-2xl border border-border bg-surface p-4 text-text-primary shadow-elevated"
      >
        {children}
      </div>
    </>
  );
}
