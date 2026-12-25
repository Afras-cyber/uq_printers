import { ExternalLink, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { SignOutButton } from "@/features/admin/auth/components/sign-out-button";
import { getStaffSession, type Staff } from "@/features/admin/auth/session";
import { ChimeToggle } from "@/features/admin/realtime/chime-toggle";

/** Who is signed in, theme, new-order chime, link to the shop and sign out: in the desktop account menu and the mobile More sheet. */
export async function AccountPanel({ staff }: { staff: Pick<Staff, "name" | "role" | "email"> }) {
  const [session, t, tRoles] = await Promise.all([
    getStaffSession(),
    getTranslations("admin.shell"),
    getTranslations("admin.panel.roles"),
  ]);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <p className="text-body font-semibold text-text-primary">
          {t("signedInAs", { name: staff.name })}
        </p>
        {staff.email && <p className="truncate text-body text-text-secondary">{staff.email}</p>}
        <p className="text-body text-text-secondary">{t("role", { role: tRoles(staff.role) })}</p>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-body text-text-primary">{t("theme")}</span>
        <ThemeToggle />
      </div>
      <ChimeToggle />
      {session.state === "ok" && !session.hasTotp && (
        <Link
          href="/admin/login/setup"
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          <ShieldCheck aria-hidden="true" />
          {t("setUpTotp")}
        </Link>
      )}
      <div className="flex flex-wrap gap-2">
        <a
          href="/"
          target="_blank"
          rel="noopener"
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          <ExternalLink aria-hidden="true" />
          {t("viewSite")}
        </a>
        <SignOutButton />
      </div>
    </div>
  );
}
