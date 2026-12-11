"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { SidebarContent } from "@/components/app-shell/sidebar";
import { Topbar } from "@/components/app-shell/topbar";
import { IconButton } from "@/components/ui/icon-button";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const drawerRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!mobileNavOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    const returnFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const focusTimer = window.setTimeout(
      () => closeButtonRef.current?.focus(),
      30,
    );

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileNavOpen(false);
        return;
      }
      if (event.key !== "Tab" || !drawerRef.current) return;
      const focusable = Array.from(
        drawerRef.current.querySelectorAll<HTMLElement>(
          "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])",
        ),
      ).filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      returnFocus?.focus();
    };
  }, [mobileNavOpen]);

  return (
    <div className="relative min-h-dvh bg-canvas">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to content
      </a>

      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="app-grid absolute inset-0 opacity-70" />
        <div className="absolute -top-[18rem] start-[16%] h-[36rem] w-[36rem] rounded-full bg-brand-600/[0.12] blur-[150px]" />
        <div className="absolute -top-32 end-[8%] h-[28rem] w-[28rem] rounded-full bg-accent-magenta/[0.07] blur-[130px]" />
        <div className="absolute -bottom-[18rem] start-[42%] h-[32rem] w-[32rem] rounded-full bg-brand-700/[0.08] blur-[160px]" />
      </div>

      <aside
        aria-label="Sidebar"
        className="fixed inset-y-0 start-0 z-40 hidden w-[272px] flex-col border-e border-line bg-[#0E0E12]/95 backdrop-blur-xl lg:flex"
      >
        <SidebarContent />
      </aside>

      {mobileNavOpen ? (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close navigation"
            onClick={() => setMobileNavOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default bg-black/70 backdrop-blur-sm animate-fade-in"
          />
          <aside
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="absolute inset-y-0 start-0 flex w-[86%] max-w-[320px] flex-col border-e border-line bg-[#0E0E12] shadow-[0_40px_100px_-20px_rgba(0,0,0,0.95)] animate-slide-in-start"
          >
            <SidebarContent
              onNavigate={() => setMobileNavOpen(false)}
              action={
                <IconButton
                  ref={closeButtonRef}
                  label="Close navigation"
                  onClick={() => setMobileNavOpen(false)}
                  className="h-8 w-8"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </IconButton>
              }
            />
          </aside>
        </div>
      ) : null}

      <div className="relative z-10 lg:ps-[272px]">
        <Topbar onOpenNavigation={() => setMobileNavOpen(true)} />

        <main
          id="main-content"
          className="mx-auto w-full max-w-[1600px] px-4 pb-8 pt-6 sm:px-6 lg:px-8 lg:pb-10 lg:pt-8"
        >
          {children}
        </main>

        <footer className="mx-auto w-full max-w-[1600px] px-4 pb-8 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-2 border-t border-line pt-5 text-[10px] text-white/30 sm:flex-row sm:items-center sm:justify-between">
            <p>© 2026 Osama Group Marketing Solutions</p>
            <p className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-1 w-1 rounded-full bg-white/25"
              />
              Frontend preview · Local mock data only
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
