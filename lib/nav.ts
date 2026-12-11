import { Building2, Gem, SlidersHorizontal, type LucideIcon } from "lucide-react";

export interface NavItem { label: string; href: string; icon: LucideIcon }
export interface NavGroup { label: string; items: NavItem[] }

export const navGroups: NavGroup[] = [
  { label: "الشغل", items: [
    { label: "المكتب", href: "/office", icon: Building2 },
    { label: "البراندات", href: "/brands", icon: Gem },
  ] },
  { label: "النظام", items: [
    { label: "الربط والموديلات", href: "/settings", icon: SlidersHorizontal },
  ] },
];

export function getNavItem(pathname: string): NavItem | undefined {
  const all = navGroups.flatMap((g) => g.items);
  if (pathname.startsWith("/projects")) return all.find((i) => i.href === "/office");
  return all.find((i) => pathname === i.href || pathname.startsWith(`${i.href}/`));
}
export function getNavGroupLabel(item: NavItem): string {
  return navGroups.find((g) => g.items.includes(item))?.label ?? "";
}
