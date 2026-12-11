"use client";

import { Phone, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Chip, RemovableChip } from "@/components/ui/chip";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { isLkMobile, normalizePhone } from "@/lib/phone";

const papers = ["art", "matte", "glossy", "kraft"] as const;
const appliedFilters = ["wedding", "goldFoil"] as const;

export function ShowcaseInteractive() {
  const t = useTranslations("dev.ui");
  const [selected, setSelected] = useState<string[]>(["art"]);
  const [applied, setApplied] = useState<string[]>([...appliedFilters]);
  const [phoneError, setPhoneError] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const toggle = (paper: string) =>
    setSelected((current) =>
      current.includes(paper) ? current.filter((p) => p !== paper) : [...current, paper],
    );

  const paperChips = papers.map((paper) => (
    <Chip key={paper} selected={selected.includes(paper)} onClick={() => toggle(paper)}>
      {t(`chips.options.${paper}`)}
    </Chip>
  ));

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const phone = new FormData(event.currentTarget).get("phone");
    const e164 = typeof phone === "string" ? normalizePhone(phone) : null;
    setPhoneError(e164 === null || !isLkMobile(e164));
  };

  return (
    <>
      <section className="flex flex-col gap-4">
        <h2 className="text-overline uppercase text-text-secondary">{t("sections.chips")}</h2>
        <div role="group" aria-label={t("chips.label")} className="flex flex-wrap gap-2">
          {paperChips}
        </div>
        <div role="group" aria-label={t("chips.applied")} className="flex flex-wrap gap-2">
          {applied.length === 0 && (
            <p className="text-body text-text-secondary">{t("chips.empty")}</p>
          )}
          {applied.map((filter) => {
            const label = t(`chips.${filter as (typeof appliedFilters)[number]}`);
            return (
              <RemovableChip
                key={filter}
                removeLabel={t("chips.remove", { label })}
                onRemove={() => setApplied((current) => current.filter((f) => f !== filter))}
              >
                {label}
              </RemovableChip>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-overline uppercase text-text-secondary">{t("sections.form")}</h2>
        <form noValidate onSubmit={onSubmit} className="flex max-w-md flex-col gap-4">
          <Field
            id="showcase-phone"
            label={t("form.phoneLabel")}
            hint={t("form.phoneHint")}
            error={phoneError ? t("form.phoneError") : undefined}
          >
            {(control) => (
              <Input
                {...control}
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder={t("form.phonePlaceholder")}
                icon={<Phone />}
              />
            )}
          </Field>
          <Field id="showcase-search" label={t("form.searchLabel")}>
            {(control) => (
              <Input
                {...control}
                type="search"
                placeholder={t("form.searchPlaceholder")}
                icon={<Search />}
              />
            )}
          </Field>
          <Button type="submit" className="self-start">
            {t("form.submit")}
          </Button>
        </form>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-overline uppercase text-text-secondary">{t("sections.overlays")}</h2>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" size="sm" onClick={() => setDialogOpen(true)}>
            {t("overlays.openDialog")}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setSheetOpen(true)}>
            {t("overlays.openSheet")}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => toast.success(t("overlays.successMessage"))}
          >
            {t("overlays.toastSuccess")}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => toast.error(t("overlays.errorMessage"))}
          >
            {t("overlays.toastError")}
          </Button>
        </div>
      </section>

      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={t("overlays.dialogTitle")}
        description={t("overlays.dialogBody")}
        footer={
          <>
            <Button variant="secondary" block onClick={() => setDialogOpen(false)}>
              {t("overlays.dialogCancel")}
            </Button>
            <Button variant="danger" block onClick={() => setDialogOpen(false)}>
              {t("overlays.dialogConfirm")}
            </Button>
          </>
        }
      />

      <Sheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title={t("overlays.sheetTitle")}
        description={t("overlays.sheetDescription")}
        footer={
          <>
            <Button variant="secondary" block onClick={() => setSelected([])}>
              {t("overlays.sheetClear")}
            </Button>
            <Button block onClick={() => setSheetOpen(false)}>
              {t("overlays.sheetApply")}
            </Button>
          </>
        }
      >
        <div role="group" aria-label={t("chips.label")} className="flex flex-wrap gap-2">
          {paperChips}
        </div>
      </Sheet>
    </>
  );
}
