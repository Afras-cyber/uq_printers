import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";

/** Centred card for the sign-in and 2FA screens (no Figma frame: Section 4 tokens). */
export async function AuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const t = await getTranslations("admin.auth");
  return (
    <div className="flex w-full max-w-md flex-col gap-6">
      <p className="text-center text-h2 font-bold text-text-primary">
        Unique <span className="text-accent">Printers</span>
      </p>
      <Card className="flex flex-col gap-6 p-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-h1 text-text-primary">{title}</h1>
          <p className="text-body-lg text-text-secondary">{subtitle}</p>
        </div>
        {children}
      </Card>
      <Link
        href="/"
        className="text-center text-body text-text-secondary underline-offset-4 hover:underline"
      >
        {t("toSite")}
      </Link>
    </div>
  );
}
