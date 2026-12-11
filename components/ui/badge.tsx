import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "neutral"
  | "purple"
  | "pink"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "outline";

const variantStyles: Record<BadgeVariant, string> = {
  neutral: "border-white/[0.08] bg-white/[0.05] text-white/60",
  purple: "border-brand-400/20 bg-brand-500/10 text-brand-200",
  pink: "border-accent-magenta/25 bg-accent-magenta/10 text-pink-200",
  success: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
  warning: "border-amber-400/20 bg-amber-400/10 text-amber-300",
  danger: "border-rose-400/20 bg-rose-400/10 text-rose-300",
  info: "border-sky-400/20 bg-sky-400/10 text-sky-300",
  outline: "border-line-strong bg-transparent text-white/60",
};

const dotStyles: Record<BadgeVariant, string> = {
  neutral: "bg-white/40",
  purple: "bg-brand-300",
  pink: "bg-pink-300",
  success: "bg-emerald-300",
  warning: "bg-amber-300",
  danger: "bg-rose-300",
  info: "bg-sky-300",
  outline: "bg-white/40",
};

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  dot?: boolean;
}

export function Badge({
  variant = "neutral",
  dot = false,
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium leading-4 tracking-[0.01em]",
        variantStyles[variant],
        className,
      )}
      {...props}
    >
      {dot ? (
        <span
          className={cn("h-1 w-1 rounded-full", dotStyles[variant])}
          aria-hidden="true"
        />
      ) : null}
      {children}
    </span>
  );
}
