"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function ErrorTrigger() {
  const t = useTranslations("dev.errorDemo");
  const [broken, setBroken] = useState(false);

  if (broken) throw new Error(t("message"));

  return (
    <Button variant="secondary" className="self-start" onClick={() => setBroken(true)}>
      {t("trigger")}
    </Button>
  );
}
