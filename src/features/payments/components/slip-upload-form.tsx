"use client";

import { CircleAlert, Hash } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { FileDropzone } from "@/features/uploads/components/file-dropzone";
import { useFileUploads } from "@/features/uploads/use-file-uploads";
import { attachPaymentSlip } from "../actions";
import { attachPaymentSlipSchema } from "../schemas";

/**
 * "Upload your slip" (Bank transfer – Upload slip – Light.png). The file goes straight to
 * Storage through a signed URL; Submit hands its id to `attachPaymentSlip`, then the page
 * re-renders in its "slip received" state.
 */
export function SlipUploadForm({ code }: { code: string }) {
  const t = useTranslations("payment.upload");
  const tv = useTranslations("validation");
  const tRoot = useTranslations();
  const router = useRouter();
  const uploads = useFileUploads("slip");
  const [pending, startTransition] = useTransition();
  const [fileError, setFileError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const slip = uploads.items.find((i) => i.status === "done" && i.fileId);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFileError(null);
    if (uploads.busy) {
      setFileError(t("waitUpload"));
      return;
    }
    const input = { code, fileId: slip?.fileId ?? "", fileName: slip?.name };
    const parsed = attachPaymentSlipSchema.safeParse(input);
    if (!parsed.success) {
      setFileError(tv("slipRequired"));
      return;
    }
    startTransition(async () => {
      const res = await attachPaymentSlip(input);
      if (res.ok) {
        router.refresh();
        return;
      }
      const fieldKey = res.fieldErrors?.fileId?.[0];
      if (fieldKey) {
        // The server removed a file it did not accept; drop it so a new one can be picked.
        if (slip) uploads.remove(slip.key);
        setFileError(fieldKey.startsWith("uploads.") ? tRoot(fieldKey) : tv(fieldKey));
        return;
      }
      setError(tRoot(res.message));
    });
  };

  return (
    <section aria-labelledby="upload-heading" className="flex flex-col gap-3">
      <h2 id="upload-heading" className="text-h2 text-text-primary">
        {t("heading")}
      </h2>
      <Card className="p-5">
        <form noValidate onSubmit={submit} className="flex flex-col gap-5">
          <Field id="slip-order" label={t("orderId")}>
            {(control) => (
              <Input
                {...control}
                value={code}
                readOnly
                icon={<Hash />}
                className="text-text-secondary"
              />
            )}
          </Field>
          <FileDropzone
            purpose="slip"
            items={uploads.items}
            full={uploads.full}
            onAdd={(files) => {
              setFileError(null);
              uploads.add(files);
            }}
            onRemove={uploads.remove}
            error={fileError ?? undefined}
          />
          {error && (
            <p role="alert" className="flex items-start gap-1.5 text-body font-medium text-danger">
              <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>{error}</span>
            </p>
          )}
          <Button type="submit" block disabled={pending}>
            {pending ? t("submitting") : t("submit")}
          </Button>
          <p className="text-center text-body text-text-secondary">{t("checkNote")}</p>
        </form>
      </Card>
    </section>
  );
}
