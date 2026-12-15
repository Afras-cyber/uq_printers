import { House, Package, Printer, ShoppingBag, ShoppingCart, type LucideIcon } from "lucide-react";

export type NavItem = {
  key: "home" | "services" | "gallery" | "shop" | "track" | "cart";
  href: string;
  /** Extra path prefixes that mark this item active (Gallery lives under the Services tab). */
  also?: string[];
};

type IconNavItem = NavItem & { icon: LucideIcon };

// Mobile bottom nav per D1 (Figma): Home, Services, Shop, Track, Cart.
export const bottomNavItems: IconNavItem[] = [
  { key: "home", href: "/", icon: House },
  { key: "services", href: "/services", icon: Printer, also: ["/gallery"] },
  { key: "shop", href: "/shop", icon: ShoppingBag },
  { key: "track", href: "/track", icon: Package, also: ["/order"] },
  { key: "cart", href: "/cart", icon: ShoppingCart, also: ["/checkout"] },
];

// md+ header links; the cart has its own button in the TopBar.
export const desktopNavItems: NavItem[] = [
  { key: "home", href: "/" },
  { key: "services", href: "/services" },
  { key: "gallery", href: "/gallery" },
  { key: "shop", href: "/shop" },
  { key: "track", href: "/track", also: ["/order"] },
];

function matches(pathname: string, prefix: string) {
  return prefix === "/"
    ? pathname === "/"
    : pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isNavItemActive(item: NavItem, pathname: string) {
  return [item.href, ...(item.also ?? [])].some((prefix) => matches(pathname, prefix));
}
