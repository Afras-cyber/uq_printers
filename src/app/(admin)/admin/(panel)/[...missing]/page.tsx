import { notFound } from "next/navigation";
import { requireStaff } from "@/features/admin/auth/session";

// Unknown /admin paths (and modules not built yet) get the admin 404 inside the shell,
// not the customer one. Real routes always win over this catch-all.
export default async function MissingAdminPage() {
  await requireStaff();
  notFound();
}
