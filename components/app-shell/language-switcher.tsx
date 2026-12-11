"use client";

import { useLanguage, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function LanguageSwitcher() {
  const { locale, setLocale, t } = useLanguage();

  return (
    <div
      role="group"
      aria-label={t("Language")}
      dir="ltr"
      className="inline-flex h-9 shrink-0 items-center rounded-xl border border-line bg-white/[0.035] p-0.5"
    >
      {(
        [
          { value: "en", label: "EN", title: "Switch to English" },
          { value: "ar", label: "AR", title: "Switch to Arabic" },
        ] satisfies { value: Locale; label: string; title: string }[]
      ).map((option) => {
        const active = locale === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => setLocale(option.value)}
            aria-pressed={active}
            aria-label={t(option.title)}
            title={t(option.title)}
            className={cn(
              "inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-1.5 text-[10px] font-semibold tracking-[0.04em] transition-colors",
              active
                ? "bg-white/[0.11] text-white shadow-sm"
                : "text-white/40 hover:bg-white/[0.05] hover:text-white/80",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
