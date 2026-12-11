import { CircleCheck, CircleX, Clock, Flame, Mail, Plus } from "lucide-react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ShowcaseInteractive } from "./showcase-interactive";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("dev.ui");
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-overline uppercase text-text-secondary">{title}</h2>
      {children}
    </section>
  );
}

// Component showcase for visual checks against docs/figma/Components.png (light + dark).
export default function UiShowcasePage() {
  const t = useTranslations("dev.ui");

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-10 px-4 py-8">
      <header className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-h1">{t("title")}</h1>
          <p className="text-body text-text-secondary">{t("subtitle")}</p>
        </div>
        <ThemeToggle />
      </header>

      <Section title={t("sections.buttons")}>
        <div className="flex flex-wrap gap-3">
          <Button>{t("buttons.primary")}</Button>
          <Button variant="secondary">{t("buttons.secondary")}</Button>
          <WhatsAppButton />
        </div>
        <div className="flex flex-wrap gap-3">
          <Button size="sm">
            <Plus aria-hidden="true" />
            {t("buttons.add")}
          </Button>
          <Button variant="ghost" size="sm">
            {t("buttons.ghost")}
          </Button>
          <Button variant="danger" size="sm">
            {t("buttons.danger")}
          </Button>
          <Button size="sm" disabled>
            {t("buttons.disabled")}
          </Button>
        </div>
      </Section>

      <Section title={t("sections.badges")}>
        <div className="flex flex-wrap gap-2">
          <Badge variant="success" icon={<CircleCheck />}>
            {t("badges.open")}
          </Badge>
          <Badge variant="danger" icon={<CircleX />}>
            {t("badges.closed")}
          </Badge>
          <Badge variant="brand" icon={<Clock />}>
            {t("badges.inProgress")}
          </Badge>
          <Badge variant="warning" icon={<Clock />}>
            {t("badges.pending")}
          </Badge>
          <Badge variant="offer">{t("badges.offer")}</Badge>
          <Badge variant="solid">{t("badges.discount")}</Badge>
          <Badge variant="solid" icon={<Flame />}>
            {t("badges.trending")}
          </Badge>
          <Badge>{t("badges.neutral")}</Badge>
        </div>
      </Section>

      <ShowcaseInteractive />

      <Section title={t("sections.cards")}>
        <Card className="flex w-44 flex-col gap-3 p-4">
          <span className="flex size-12 items-center justify-center rounded-xl bg-brand-soft text-accent">
            <Mail aria-hidden="true" className="size-6" />
          </span>
          <h3 className="text-h3">{t("cards.title")}</h3>
          <p className="text-small text-text-secondary">{t("cards.body")}</p>
        </Card>
      </Section>

      <Section title={t("sections.skeleton")}>
        <Card className="flex w-44 flex-col gap-3 p-4" aria-busy="true">
          <Skeleton className="size-12 rounded-xl" />
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </Card>
      </Section>
    </main>
  );
}
