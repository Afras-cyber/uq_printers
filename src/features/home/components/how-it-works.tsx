import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/card";

const steps = ["choose", "confirm", "track"] as const;

export function HowItWorks() {
  const t = useTranslations("home.howItWorks");

  return (
    <Card className="p-4">
      <ol className="flex flex-col gap-5">
        {steps.map((step, index) => (
          <li key={step} className="flex gap-3">
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-body font-semibold text-accent"
            >
              {index + 1}
            </span>
            <div className="flex flex-col gap-0.5">
              <h3 className="text-body-lg font-medium text-text-primary">
                {t(`steps.${step}.title`)}
              </h3>
              <p className="text-small text-text-secondary">{t(`steps.${step}.body`)}</p>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}
