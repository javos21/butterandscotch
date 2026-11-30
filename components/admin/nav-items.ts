import { ClipboardList, CreditCard, House, type LucideIcon, Settings, Users, UtensilsCrossed } from "lucide-react";

export type AdminNavLabel = "Home" | "Orders" | "Payments" | "Customers" | "Menu" | "Settings";

export type AdminNavItem = { href: string; label: AdminNavLabel; icon: LucideIcon };

/** The six staff sections, shared by the phone tab bar and the desktop sidebar. */
export const ADMIN_NAV: AdminNavItem[] = [
  { href: "/admin", label: "Home", icon: House },
  { href: "/admin/orders", label: "Orders", icon: ClipboardList },
  { href: "/admin/payments", label: "Payments", icon: CreditCard },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/menu", label: "Menu", icon: UtensilsCrossed },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

/** `/admin` is active only on exactly `/admin`; every other item is active on its prefix. */
export function isActive(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}
