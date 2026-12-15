import { Clock } from "lucide-react";
import { cn } from "@/lib/cn";

type ShopStatusProps = {
  isOpen: boolean;
  /** Already translated, e.g. "Open now · closes 6:30 PM" or "Closed today · Poya day". */
  title: string;
  message: string;
  className?: string;
};

export function ShopStatus({ isOpen, title, message, className }: ShopStatusProps) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-2xl px-4 py-3",
        isOpen ? "bg-success-soft" : "bg-danger-soft",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-full bg-surface",
          isOpen ? "text-success" : "text-danger",
        )}
      >
        <Clock className="size-5" />
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className={cn("text-body-lg font-medium", isOpen ? "text-success" : "text-danger")}>
          {title}
        </p>
        <p className="text-body text-text-secondary">{message}</p>
      </div>
    </div>
  );
}
