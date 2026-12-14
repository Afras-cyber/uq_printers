import { LogOut } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { signOut } from "../actions";

export async function SignOutButton() {
  const t = await getTranslations("admin.auth");
  return (
    <form action={signOut}>
      <Button type="submit" variant="secondary" size="sm">
        <LogOut aria-hidden="true" />
        {t("signOut")}
      </Button>
    </form>
  );
}
