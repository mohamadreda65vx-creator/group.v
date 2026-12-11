"use client";

import { usePathname } from "next/navigation";
import { LogOut, Menu } from "lucide-react";
import { LanguageSwitcher } from "@/components/app-shell/language-switcher";
import { IconButton } from "@/components/ui/icon-button";
import { getNavGroupLabel, getNavItem } from "@/lib/nav";

export function Topbar({ onOpenNavigation }: { onOpenNavigation: () => void }) {
  const pathname = usePathname();
  const item = getNavItem(pathname);
  return (
    <header className="no-print sticky top-0 z-30 border-b border-line bg-canvas/80 backdrop-blur-xl">
      <div className="flex h-16 items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:h-[72px] lg:px-8">
        <IconButton label="Open navigation menu" onClick={onOpenNavigation} className="lg:hidden" aria-haspopup="dialog">
          <Menu className="h-5 w-5" aria-hidden="true" />
        </IconButton>
        <div className="min-w-0 flex-1">
          <p className="hidden truncate text-[10px] tracking-[0.12em] text-white/45 sm:block">Osama Group · {item ? getNavGroupLabel(item) : ""}</p>
          <h2 className="truncate text-[14px] font-semibold text-white sm:mt-0.5">{item?.label ?? "المكتب"}</h2>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <LanguageSwitcher />
          <IconButton label="تسجيل الخروج" onClick={() => { window.location.href = "/auth/sign-out"; }}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </div>
      </div>
    </header>
  );
}
