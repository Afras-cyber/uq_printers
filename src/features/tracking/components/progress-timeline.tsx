import { Check } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { cn } from "@/lib/cn";
import { buildProgress } from "../progress";
import type { OrderView } from "../view";

/** Progress list from the Track order frames: done ✓ with time, current ring, then to come. */
export function ProgressTimeline({ order }: { order: OrderView }) {
  const t = useTranslations("tracking");
  const format = useFormatter();
  const steps = buildProgress(order);
  const when = (iso: string) =>
    format.dateTime(new Date(iso), {
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    });

  return (
    <ol className="flex flex-col">
      {steps.map((step, i) => {
        const last = i === steps.length - 1;
        const detail =
          step.state === "current" && t.has(`current.${order.status}`)
            ? t(`current.${order.status}`)
            : step.at
              ? when(step.at)
              : null;
        return (
          <li key={step.key} data-step={step.key} data-state={step.state} className="flex gap-4">
            <div className="flex flex-col items-center">
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full border-2",
                  step.state === "done" && "border-success bg-success text-on-brand",
                  step.state === "current" && "border-accent bg-brand-soft",
                  step.state === "todo" && "border-border bg-surface",
                )}
              >
                {step.state === "done" && <Check className="size-4" strokeWidth={3} />}
                {step.state === "current" && <span className="size-2.5 rounded-full bg-accent" />}
              </span>
              {!last && (
                <span
                  aria-hidden="true"
                  className={cn("w-0.5 flex-1", step.state === "done" ? "bg-success" : "bg-border")}
                />
              )}
            </div>
            <div className={cn("flex flex-col pb-5", last && "pb-0")}>
              <span
                className={cn(
                  "text-body-lg",
                  step.state === "todo" ? "text-text-secondary" : "font-medium text-text-primary",
                )}
              >
                {t(`steps.${step.key}`)}
                <span className="sr-only"> · {t(`stepState.${step.state}`)}</span>
              </span>
              {detail && <span className="text-small text-text-secondary">{detail}</span>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
