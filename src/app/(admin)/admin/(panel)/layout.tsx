import { Suspense, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { requireStaff } from "@/features/admin/auth/session";
import { AdminShell } from "@/features/admin/shell/components/admin-shell";

// Layer 2 of the admin gate. Layouts do not re-run on every navigation, so each admin page
// and server action checks again (requireStaff / getActionStaff); RLS is layer 3.
async function Gate({ children }: { children: ReactNode }) {
  const staff = await requireStaff();
  return <AdminShell staff={staff}>{children}</AdminShell>;
}

function ShellSkeleton() {
  return (
    <div aria-busy="true" className="flex min-h-dvh w-full flex-1">
      <Skeleton className="hidden h-dvh w-[76px] rounded-none md:block lg:w-64" />
      <div className="flex flex-1 flex-col gap-4 p-4">
        <Skeleton className="h-11 w-full" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
        <Skeleton className="h-40 rounded-2xl" />
      </div>
    </div>
  );
}

export default function AdminPanelLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}
