import {
  ChartColumn,
  FolderTree,
  Images,
  LayoutDashboard,
  Package,
  ReceiptText,
  ScrollText,
  Settings,
  ShoppingBag,
  Tag,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { roleAtLeast, type StaffRole } from "@/features/admin/auth/rules";

export type AdminNavKey =
  | "dashboard"
  | "orders"
  | "quotes"
  | "payments"
  | "customers"
  | "products"
  | "categories"
  | "gallery"
  | "offers"
  | "settings"
  | "staff"
  | "reports"
  | "audit";

export type AdminNavGroup = "work" | "catalogue" | "shop";

export type AdminNavItem = {
  key: AdminNavKey;
  href: string;
  icon: LucideIcon;
  group: AdminNavGroup;
  /** Lowest role that sees the item (Plan §11.3). Pages check again with requireStaff. */
  minRole: StaffRole;
  /** One of the 3 mobile tabs; the rest live in the "More" sheet (Plan §11.1). */
  tab?: boolean;
};

// Plan §11.2 routes. Modules without a page yet (S10/S11) still appear, so the shell is final.
export const adminNavItems: AdminNavItem[] = [
  {
    key: "dashboard",
    href: "/admin",
    icon: LayoutDashboard,
    group: "work",
    minRole: "staff",
    tab: true,
  },
  {
    key: "orders",
    href: "/admin/orders",
    icon: Package,
    group: "work",
    minRole: "staff",
    tab: true,
  },
  {
    key: "quotes",
    href: "/admin/quotes",
    icon: ReceiptText,
    group: "work",
    minRole: "staff",
    tab: true,
  },
  { key: "payments", href: "/admin/payments", icon: Wallet, group: "work", minRole: "staff" },
  { key: "customers", href: "/admin/customers", icon: Users, group: "work", minRole: "staff" },
  {
    key: "products",
    href: "/admin/products",
    icon: ShoppingBag,
    group: "catalogue",
    minRole: "staff",
  },
  {
    key: "categories",
    href: "/admin/categories",
    icon: FolderTree,
    group: "catalogue",
    minRole: "manager",
  },
  { key: "gallery", href: "/admin/gallery", icon: Images, group: "catalogue", minRole: "manager" },
  { key: "offers", href: "/admin/offers", icon: Tag, group: "catalogue", minRole: "manager" },
  { key: "settings", href: "/admin/settings", icon: Settings, group: "shop", minRole: "staff" },
  { key: "reports", href: "/admin/reports", icon: ChartColumn, group: "shop", minRole: "manager" },
  { key: "audit", href: "/admin/audit", icon: ScrollText, group: "shop", minRole: "manager" },
  { key: "staff", href: "/admin/staff", icon: UserCog, group: "shop", minRole: "owner" },
];

export const adminNavGroups: AdminNavGroup[] = ["work", "catalogue", "shop"];

export function navItemsFor(role: StaffRole): AdminNavItem[] {
  return adminNavItems.filter((item) => roleAtLeast(role, item.minRole));
}

/** Dashboard matches /admin only; other items match their path and anything below it. */
export function isAdminNavActive(item: Pick<AdminNavItem, "href">, pathname: string): boolean {
  if (item.href === "/admin") return pathname === "/admin";
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
