"use client";

import { Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** Copies a value (order ID, phone) and confirms with a toast. */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const t = useTranslations("admin.orders.customer");
  return (
    <Button
      type="button"
      size="sm"
      variant="secondary"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        toast.success(t("copied", { value }));
      }}
    >
      <Copy aria-hidden="true" />
      {label}
    </Button>
  );
}
