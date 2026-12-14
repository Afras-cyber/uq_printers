"use client";

import { useTranslations } from "next-intl";
import { FileDropzone } from "@/features/uploads/components/file-dropzone";
import { useFileUploads } from "@/features/uploads/use-file-uploads";
import type { UploadPurpose } from "@/features/uploads/file-types";

function Demo({ purpose }: { purpose: UploadPurpose }) {
  const uploads = useFileUploads(purpose);
  return (
    <div data-upload-demo={purpose} className="flex flex-col gap-2">
      <FileDropzone
        purpose={purpose}
        items={uploads.items}
        full={uploads.full}
        onAdd={uploads.add}
        onRemove={uploads.remove}
      />
      <output data-file-ids="" className="sr-only">
        {uploads.fileIds.join(",")}
      </output>
    </div>
  );
}

/** Real signed uploads to the dev `incoming` bucket (S7.1); files are swept after 24 h. */
export function UploadDemo() {
  const t = useTranslations("dev.ui");
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-overline uppercase text-text-secondary">{t("sections.uploads")}</h2>
      <div className="grid gap-6 md:grid-cols-2">
        <Demo purpose="print" />
        <Demo purpose="slip" />
      </div>
    </section>
  );
}
