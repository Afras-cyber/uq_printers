"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";
import { buttonVariants } from "@/components/ui/button";

/** Copies the order ID; the code stays on screen if the clipboard is blocked. */
export function CopyCodeButton({
  code,
  label,
  copied,
}: {
  code: string;
  label: string;
  copied: string;
}) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(copied);
    } catch {
      // Clipboard blocked: the code is still visible to select by hand.
    }
  };
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={label}
      className={buttonVariants({ variant: "secondary", size: "icon" })}
    >
      <Copy aria-hidden="true" />
    </button>
  );
}
