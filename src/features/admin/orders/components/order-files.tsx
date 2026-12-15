import { FileText } from "lucide-react";
import { useTranslations } from "next-intl";
import { formatInShopTime } from "@/lib/dates";
import type { OrderDetail } from "../queries";
import { DetailSection } from "./detail-section";

const sizeLabel = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** Designs, slips and proofs through short-lived signed links (private `orders` bucket). */
export function OrderFiles({ detail }: { detail: OrderDetail }) {
  const t = useTranslations("admin.orders.files");
  const { files } = detail;

  return (
    <DetailSection title={t("title")} id="order-files">
      {files.length === 0 && <p className="text-body text-text-secondary">{t("none")}</p>}
      <ul className="grid gap-3 sm:grid-cols-2">
        {files.map((file) => {
          const name = file.original_name || t("untitled");
          const isImage = file.mime.startsWith("image/");
          return (
            <li
              key={file.id}
              className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3"
            >
              {file.url && isImage && (
                <a href={file.url} target="_blank" rel="noopener noreferrer" className="block">
                  {/* Signed, expiring URL from private storage: next/image cannot cache it. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={file.url}
                    alt={name}
                    loading="lazy"
                    className="max-h-48 w-full rounded-md bg-surface-alt object-contain"
                  />
                </a>
              )}
              <div className="flex min-w-0 items-start gap-2">
                <FileText
                  aria-hidden="true"
                  className="mt-0.5 size-5 shrink-0 text-text-secondary"
                />
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-body font-medium text-text-primary">{name}</span>
                  <span className="text-small text-text-secondary">
                    {t(`kind.${file.kind}`)} · {sizeLabel(file.size)} ·{" "}
                    {formatInShopTime(file.created_at, "d MMM, h:mm a")}
                  </span>
                </div>
              </div>
              {file.url ? (
                <a
                  href={file.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center text-body font-medium text-text-primary underline underline-offset-4"
                >
                  {t("open")}
                  <span className="sr-only">: {name}</span>
                </a>
              ) : (
                <p className="text-body text-danger">{t("unavailable")}</p>
              )}
            </li>
          );
        })}
      </ul>
    </DetailSection>
  );
}
