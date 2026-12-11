import type { HTMLAttributes, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function Card({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "panel-sheen rounded-2xl border border-line bg-panel shadow-card",
        className,
      )}
      {...props}
    />
  );
}

interface CardHeaderProps {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: LucideIcon;
  className?: string;
}

export function CardHeader({
  title,
  description,
  action,
  icon: Icon,
  className,
}: CardHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-start justify-between gap-4 px-5 pb-4 pt-5 sm:px-6 sm:pt-6",
        className,
      )}
    >
      <div className="min-w-[150px] flex-1">
        <div className="flex items-center gap-2">
          {Icon ? (
            <Icon
              className="h-4 w-4 shrink-0 text-brand-300"
              aria-hidden="true"
            />
          ) : null}
          <h2 className="truncate text-sm font-semibold tracking-[-0.01em] text-white">
            {title}
          </h2>
        </div>
        {description ? (
          <p className="mt-1 text-xs leading-relaxed text-white/50">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
