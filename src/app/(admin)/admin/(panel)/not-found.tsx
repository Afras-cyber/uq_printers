import { SearchX } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";

// Renders inside the admin shell: unknown /admin paths (via [...missing]) and pages a role
// may not open (requireStaff → notFound()).
export default function AdminNotFound() {
  const t = useTranslations("admin.shell.notFound");
  return (
    <ErrorState icon={<SearchX />} title={t("title")} description={t("description")}>
      <Link href="/admin" className={buttonVariants()}>
        {t("back")}
      </Link>
    </ErrorState>
  );
}
