"use client";

import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useCustomerAction } from "@/features/admin/customers/components/use-customer-action";
import { downloadText } from "@/lib/download";
import { exportReportCsv, type ReportName } from "../actions";
import type { ReportRange, TopOrder } from "../range";

type Props = { report: ReportName; range: ReportRange; by?: TopOrder; title: string };

export function ReportExport({ report, range, by, title }: Props) {
  const t = useTranslations("admin.reports.export");
  const { pending, error, run } = useCustomerAction();
  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="secondary"
        size="sm"
        disabled={pending}
        aria-label={t("label", { title })}
        onClick={() =>
          run(() => exportReportCsv({ report, range, by }), t("done"), downloadText, {
            refresh: false,
          })
        }
      >
        <Download aria-hidden="true" />
        {pending ? t("working") : t("button")}
      </Button>
      {error && (
        <p role="alert" className="text-small text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
