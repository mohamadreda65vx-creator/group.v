"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { BrandLogo } from "@/components/app-shell/brand-logo";
import { getNavItem, navGroups } from "@/lib/nav";
import { cn } from "@/lib/utils";

export function SidebarContent({ onNavigate, action }: { onNavigate?: () => void; action?: ReactNode }) {
  const pathname = usePathname();
  const current = getNavItem(pathname);
  return (
    <div className="relative flex h-full min-h-0 flex-col">
      <span aria-hidden="true" className="sidebar-glow" />
      <div className="relative flex items-center gap-2 px-5 pb-5 pt-5">
        <BrandLogo onNavigate={onNavigate} className="flex-1" />
        {action}
      </div>
      <div className="mx-5 h-px bg-gradient-to-r from-white/[0.08] via-white/[0.04] to-transparent" />
      <nav aria-label="Main navigation" className="sidebar-scroll relative flex-1 overflow-y-auto px-3 pb-3 pt-4">
        {navGroups.map((group, i) => (
          <div key={group.label} className={cn(i > 0 && "mt-5")}>
            <p className="px-3 pb-1.5 text-[10px] font-semibold tracking-[0.12em] text-white/45">{group.label}</p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = current?.href === item.href;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium outline-offset-2 transition-colors",
                      active ? "bg-gradient-to-r from-brand-600/25 via-brand-500/[0.08] to-transparent !text-white" : "text-white/65 hover:bg-white/[0.06] hover:!text-white",
                    )}
                  >
                    {active ? <span aria-hidden="true" className="absolute inset-y-2 start-0 w-[2.5px] rounded-full bg-gradient-to-b from-brand-400 to-accent-magenta" /> : null}
                    <Icon className={cn("h-[17px] w-[17px] shrink-0", active ? "text-brand-300" : "text-white/50 group-hover:text-white")} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="relative border-t border-line p-4">
        <p className="text-[11px] leading-5 text-white/40">فريقك شغّال طول ما صفحة المكتب مفتوحة.</p>
      </div>
    </div>
  );
}
