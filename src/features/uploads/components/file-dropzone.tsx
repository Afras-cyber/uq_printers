"use client";

import { CircleAlert, CircleCheck, FileText, LoaderCircle, Upload, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { uploadRules, type UploadPurpose } from "../file-types";
import type { UploadItem } from "../use-file-uploads";
import { formatBytes } from "../format";

type FileDropzoneProps = {
  purpose: UploadPurpose;
  items: UploadItem[];
  full: boolean;
  onAdd: (files: File[]) => void;
  onRemove: (key: string) => void;
  /** Already-translated field error (e.g. "add at least one file"). */
  error?: string;
  /** Overrides the "Tap to upload…" line, e.g. "Upload your design (optional)". */
  title?: string;
};

/** "Tap to upload" area + file rows (Bank transfer – Upload slip – Light.png). */
export function FileDropzone({
  purpose,
  items,
  full,
  onAdd,
  onRemove,
  error,
  title,
}: FileDropzoneProps) {
  const t = useTranslations("uploads");
  const id = useId();
  const [dragging, setDragging] = useState(false);
  const rules = uploadRules[purpose];
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  return (
    <div className="flex flex-col gap-3">
      <label
        htmlFor={id}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!full) onAdd(Array.from(e.dataTransfer.files));
        }}
        className={cn(
          "flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-surface-alt px-4 py-6 text-center transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand",
          dragging && "border-brand bg-brand-soft",
          full ? "cursor-not-allowed opacity-60" : "hover:border-brand",
          error && "border-danger",
        )}
      >
        <Upload aria-hidden="true" className="size-7 text-accent" />
        <span className="text-body-lg font-medium text-text-primary">
          {title ?? t(purpose === "slip" ? "tapSlip" : "tapPrint")}
        </span>
        <span id={hintId} className="text-small text-text-secondary">
          {t(purpose === "slip" ? "hintSlip" : "hintPrint", { max: rules.maxFiles })}
        </span>
        <input
          id={id}
          type="file"
          className="sr-only"
          accept={rules.accept}
          multiple={rules.maxFiles > 1}
          disabled={full}
          aria-describedby={[hintId, error && errorId].filter(Boolean).join(" ")}
          aria-invalid={error ? true : undefined}
          onChange={(e) => {
            onAdd(Array.from(e.target.files ?? []));
            e.target.value = ""; // allow picking the same file again after removing it
          }}
        />
      </label>
      {error && (
        <p id={errorId} className="flex items-start gap-1.5 text-body font-medium text-danger">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </p>
      )}

      {items.length > 0 && (
        <ul aria-label={t("listLabel")} className="flex flex-col gap-2">
          {items.map((item) => (
            <FileRow
              key={item.key}
              item={item}
              maxBytes={rules.maxBytes}
              maxFiles={rules.maxFiles}
              onRemove={() => onRemove(item.key)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function FileRow({
  item,
  maxBytes,
  maxFiles,
  onRemove,
}: {
  item: UploadItem;
  maxBytes: number;
  maxFiles: number;
  onRemove: () => void;
}) {
  const t = useTranslations("uploads");
  const size = formatBytes(item.size);
  const done = item.status === "done";
  const failed = item.status === "error";

  const status = failed
    ? t(`errors.${item.error ?? "network"}`, { max: formatBytes(maxBytes), count: maxFiles })
    : item.status === "uploading"
      ? t("uploading", { size, percent: item.progress })
      : item.status === "verifying"
        ? t("verifying", { size })
        : t("uploaded", { size });

  return (
    <li
      data-upload-status={item.status}
      className={cn(
        "flex items-center gap-3 rounded-2xl px-4 py-3",
        done && "bg-success-soft",
        failed && "bg-danger-soft",
        !done && !failed && "bg-surface-alt",
      )}
    >
      <FileText
        aria-hidden="true"
        className={cn(
          "size-6 shrink-0",
          done ? "text-success" : failed ? "text-danger" : "text-text-secondary",
        )}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-body-lg font-medium text-text-primary">{item.name}</span>
        <span
          role="status"
          className={cn("text-small", failed ? "text-danger" : "text-text-secondary")}
        >
          {status}
        </span>
        {item.status === "uploading" && (
          <progress
            max={100}
            value={item.progress}
            aria-label={t("progress", { name: item.name })}
            className="h-1.5 w-full overflow-hidden rounded-full accent-brand"
          />
        )}
      </div>
      {done && <CircleCheck aria-hidden="true" className="size-6 shrink-0 text-success" />}
      {(item.status === "uploading" || item.status === "verifying") && (
        <LoaderCircle
          aria-hidden="true"
          className="size-5 shrink-0 animate-spin text-text-secondary motion-reduce:animate-none"
        />
      )}
      {(done || failed) && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("remove", { name: item.name })}
          onClick={onRemove}
        >
          <X aria-hidden="true" />
        </Button>
      )}
    </li>
  );
}
