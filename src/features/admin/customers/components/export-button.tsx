"use client";

import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { exportCustomersCsv } from "../actions";
import type { CustomerFilters } from "../filters";
import { useCustomerAction } from "./use-customer-action";

/** Owner and manager: the current list (filters and sort, all pages) as UTF-8 BOM CSV. */
export function ExportButton({ filters }: { filters: CustomerFilters }) {
  const t = useTranslations("admin.customers.export");
  const { pending, error, run } = useCustomerAction();
  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={pending}
        onClick={() =>
          run(
            () =>
              exportCustomersCsv({ q: filters.q, segment: filters.segment, sort: filters.sort }),
            null,
            (file) => {
              const url = URL.createObjectURL(
                new Blob([file.content], { type: "text/csv;charset=utf-8" }),
              );
              const anchor = document.createElement("a");
              anchor.href = url;
              anchor.download = file.name;
              anchor.click();
              URL.revokeObjectURL(url);
              if (file.truncated) toast.warning(t("truncated"));
              else toast.success(t("done"));
            },
            { refresh: false },
          )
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
