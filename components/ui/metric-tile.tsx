import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function MetricTile({
  label,
  value,
  hint,
  icon,
  tone = "purple",
  className,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: ReactNode;
  tone?: "purple" | "pink" | "sky" | "emerald" | "amber";
  className?: string;
}) {
  const tones = {
    purple: "border-brand-400/15 bg-brand-500/[0.07] text-brand-300",
    pink: "border-accent-magenta/15 bg-accent-magenta/[0.07] text-pink-300",
    sky: "border-sky-400/15 bg-sky-500/[0.07] text-sky-300",
    emerald: "border-emerald-400/15 bg-emerald-500/[0.07] text-emerald-300",
    amber: "border-amber-400/15 bg-amber-500/[0.07] text-amber-300",
  };

  return (
    <div
      className={cn(
        "panel-sheen rounded-xl border border-line bg-panel px-4 py-3.5 shadow-card",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[9px] font-medium uppercase tracking-[0.12em] text-white/35">
          {label}
        </p>
        {icon ? (
          <span
            className={cn(
              "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border",
              tones[tone],
            )}
          >
            {icon}
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-[22px] font-semibold tracking-[-0.03em] text-white tabular-nums">
        {value}
      </p>
      {hint ? (
        <p className="mt-1 text-[9.5px] leading-4 text-white/30">{hint}</p>
      ) : null}
    </div>
  );
}
