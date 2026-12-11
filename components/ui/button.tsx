import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "outline";
export type ButtonSize = "sm" | "md";

const baseStyles =
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-xl font-medium transition-all duration-200 disabled:pointer-events-none disabled:opacity-45";

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-brand-gradient text-white shadow-[0_10px_30px_-16px_rgba(168,85,247,0.9)] hover:brightness-110 active:brightness-95",
  secondary:
    "border border-line bg-white/[0.04] text-white/75 hover:border-line-strong hover:bg-white/[0.07] hover:text-white",
  ghost: "text-white/55 hover:bg-white/[0.05] hover:text-white",
  outline:
    "border border-brand-400/25 bg-brand-500/[0.07] text-brand-200 hover:border-brand-400/40 hover:bg-brand-500/[0.12]",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-10 px-4 text-[13px]",
};

interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

export function buttonStyles({
  variant = "secondary",
  size = "sm",
  className,
}: ButtonStyleOptions = {}) {
  return cn(baseStyles, variantStyles[variant], sizeStyles[size], className);
}

export function Button({
  variant = "secondary",
  size = "sm",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & ButtonStyleOptions) {
  return (
    <button
      type={type}
      className={buttonStyles({ variant, size, className })}
      {...props}
    />
  );
}

export function ButtonLink({
  variant = "secondary",
  size = "sm",
  className,
  ...props
}: ComponentProps<typeof Link> & ButtonStyleOptions) {
  return (
    <Link
      className={buttonStyles({ variant, size, className })}
      {...props}
    />
  );
}
