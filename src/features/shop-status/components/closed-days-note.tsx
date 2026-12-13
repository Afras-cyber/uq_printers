import { Clock } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { cn } from "@/lib/cn";
import { formatClosedDays } from "../format";
import { getShopInfo } from "../queries";
import { summarizeHours } from "../summary";

type ClosedDaysNoteProps = {
  /** Which follow-up line to show: quote/file requests or reloads. */
  kind: "requests" | "reloads";
  className?: string;
};

/** Static reminder that requests sent on closed days wait for the next opening. */
export async function ClosedDaysNote({ kind, className }: ClosedDaysNoteProps) {
  const [info, t, format] = await Promise.all([
    getShopInfo(),
    getTranslations("shopStatus.closedNote"),
    getFormatter(),
  ]);
  const { closedDays } = summarizeHours(info.hours);
  const days =
    closedDays.length > 0
      ? t("closedEvery", { days: formatClosedDays(format, closedDays) })
      : t("closedPoya");

  return (
    <p
      className={cn(
        "flex items-start gap-3 rounded-2xl bg-warning-soft px-4 py-3 text-body text-warning",
        className,
      )}
    >
      <Clock aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <span>
        {days} {t(kind)}
      </span>
    </p>
  );
}
