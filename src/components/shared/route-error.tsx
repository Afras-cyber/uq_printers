"use client";

import { RotateCw, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ErrorState } from "./error-state";

export type RouteErrorProps = {
  error: unknown;
  retry: () => void;
};

function errorDigest(error: unknown) {
  return error instanceof Error && "digest" in error && typeof error.digest === "string"
    ? error.digest
    : undefined;
}

/** Fallback UI shared by the `error.tsx` / `global-error.tsx` boundaries. */
export function RouteError({ error, retry }: RouteErrorProps) {
  const t = useTranslations("pages.error");
  const tActions = useTranslations("common.actions");
  const digest = errorDigest(error);

  useEffect(() => {
    // Class + digest only: messages can carry customer data (no PII in logs).
    const name = error instanceof Error ? error.name : typeof error;
    console.error(`[route-error] ${name}`, digest ?? "");
  }, [error, digest]);

  return (
    <ErrorState
      icon={<TriangleAlert />}
      title={t("title")}
      description={t("description")}
      footnote={digest && t("reference", { digest })}
    >
      <Button onClick={() => retry()}>
        <RotateCw aria-hidden="true" />
        {tActions("retry")}
      </Button>
      {/* Full page load on purpose: the broken tree (possibly the layout) is discarded. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className={buttonVariants({ variant: "secondary" })}>
        {t("home")}
      </a>
    </ErrorState>
  );
}
