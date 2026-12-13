"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Hash, Phone } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { saveTrackPrefill } from "../prefill";
import { trackOrderSchema, type TrackOrderInput, type TrackOrderValues } from "../schemas";

/** Home "Track your order" shortcut: validates locally, then continues on /track. */
export function QuickTrackForm() {
  const t = useTranslations("home.track");
  const tValidation = useTranslations("validation");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TrackOrderInput, unknown, TrackOrderValues>({
    resolver: zodResolver(trackOrderSchema),
    defaultValues: { phone: "", code: "" },
  });

  const onSubmit = (values: TrackOrderValues) => {
    saveTrackPrefill(values);
    startTransition(() => router.push("/track"));
  };

  const errorText = (message?: string) => (message ? tValidation(message) : undefined);

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <Field id="quick-track-phone" label={t("phone")} error={errorText(errors.phone?.message)}>
        {(control) => (
          <Input
            {...control}
            {...register("phone")}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder={t("phonePlaceholder")}
            icon={<Phone />}
          />
        )}
      </Field>
      <Field id="quick-track-code" label={t("code")} error={errorText(errors.code?.message)}>
        {(control) => (
          <Input
            {...control}
            {...register("code")}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            placeholder={t("codePlaceholder")}
            icon={<Hash />}
          />
        )}
      </Field>
      <Button type="submit" block disabled={pending}>
        {pending ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
