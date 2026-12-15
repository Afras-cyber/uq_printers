import { getTranslations } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { SignOutButton } from "@/features/admin/auth/components/sign-out-button";
import { requireStaff } from "@/features/admin/auth/session";

// Layer 2 of the admin gate. Layouts do not re-run on every navigation, so each admin page
// and server action checks again (requireStaff / getActionStaff); RLS is layer 3.
async function Gate({ children }: { children: ReactNode }) {
  const [staff, t] = await Promise.all([requireStaff(), getTranslations("admin.panel")]);
  return (
    <>
      {/* S9.2 replaces this bar with the responsive admin shell. */}
      <header className="flex items-center justify-between gap-4 border-b border-border bg-surface px-4 py-3">
        <p className="text-body text-text-secondary">
          {t("welcome", { name: staff.name, role: t(`roles.${staff.role}`) })}
        </p>
        <SignOutButton />
      </header>
      {children}
    </>
  );
}

export default function AdminPanelLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div aria-busy="true" className="flex flex-col gap-4 p-4">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-40 rounded-2xl" />
        </div>
      }
    >
      <Gate>{children}</Gate>
    </Suspense>
  );
}
