import { CalendarX, MailWarning } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";

function Alert({
  tone,
  icon,
  children,
  action,
}: {
  tone: "danger" | "warning";
  icon: ReactNode;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center",
        tone === "danger" ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning",
      )}
    >
      <span aria-hidden="true" className="[&_svg]:size-5">
        {icon}
      </span>
      <p className="flex-1 text-body font-medium">{children}</p>
      {action}
    </div>
  );
}

/** Failing customer emails (Plan §15) and missing Poya/holiday closures (Plan §8.3). */
export function DashboardAlerts({
  failedEmails,
  closuresMissing,
  canEditClosures,
}: {
  failedEmails: number;
  closuresMissing: boolean;
  canEditClosures: boolean;
}) {
  const t = useTranslations("admin.dashboard");
  if (failedEmails === 0 && !closuresMissing) return null;

  return (
    <section aria-label={t("alerts")} className="flex flex-col gap-3">
      {failedEmails > 0 && (
        <Alert tone="danger" icon={<MailWarning />}>
          {t("outbox", { count: failedEmails })}
        </Alert>
      )}
      {closuresMissing && (
        <Alert
          tone="warning"
          icon={<CalendarX />}
          action={
            canEditClosures && (
              <Link
                href="/admin/settings/closures"
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                {t("closuresAction")}
              </Link>
            )
          }
        >
          {t("closures")}
        </Alert>
      )}
    </section>
  );
}
