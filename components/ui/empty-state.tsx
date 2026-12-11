import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-white/[0.015] px-5 py-10 text-center",
        className,
      )}
    >
      {icon ? (
        <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-brand-400/15 bg-brand-500/[0.07] text-brand-300">
          {icon}
        </span>
      ) : null}
      <p className="mt-3 text-[12.5px] font-semibold text-white/75">{title}</p>
      <p className="mt-1 max-w-md text-[10.5px] leading-5 text-white/35">
        {description}
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
