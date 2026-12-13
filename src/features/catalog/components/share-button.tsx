"use client";

import { Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { buttonVariants } from "@/components/ui/button";

/** Native share sheet on phones; copies the link elsewhere. */
export function ShareButton({ title, label }: { title: string; label?: string }) {
  const t = useTranslations("product");

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        // Dismissed by the user: nothing to do.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("copied"));
    } catch {
      // Clipboard blocked: the address bar still has the link.
    }
  };

  return (
    <button
      type="button"
      onClick={share}
      aria-label={label ?? t("share")}
      className={buttonVariants({ variant: "secondary", size: "icon" })}
    >
      <Share2 aria-hidden="true" />
    </button>
  );
}
