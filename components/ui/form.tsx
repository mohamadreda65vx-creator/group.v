import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";

const controlBase =
  "w-full rounded-xl border border-line-strong bg-white/[0.035] px-3 text-[12.5px] text-white/85 placeholder:text-white/25 transition-colors hover:border-white/20 focus:border-brand-400/60 focus:bg-white/[0.05] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50";

export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <label
        htmlFor={htmlFor}
        className="flex items-center gap-1 text-[10.5px] font-medium uppercase tracking-[0.1em] text-white/45"
      >
        {label}
        {required ? (
          <span className="text-accent-magenta" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      <div className="mt-1.5">{children}</div>
      {error ? (
        <p className="mt-1.5 text-[10px] leading-4 text-rose-300" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-[10px] leading-4 text-white/30">{hint}</p>
      ) : null}
    </div>
  );
}

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(controlBase, "h-10", className)} {...props} />;
}

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(controlBase, "min-h-[92px] resize-y py-2.5 leading-5", className)}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        controlBase,
        "h-10 cursor-pointer appearance-none bg-[#141419] pe-8",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Checkbox({
  label,
  description,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: ReactNode;
  description?: ReactNode;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-2.5 rounded-lg text-[11px] leading-5 text-white/65",
        props.disabled && "cursor-not-allowed opacity-50",
        className,
      )}
    >
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-line-strong bg-white/[0.04] accent-brand-500"
        {...props}
      />
      <span className="min-w-0">
        <span className="block font-medium text-white/70">{label}</span>
        {description ? (
          <span className="mt-0.5 block text-[10px] leading-4 text-white/35">
            {description}
          </span>
        ) : null}
      </span>
    </label>
  );
}

export function FormSection({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("space-y-4", className)}>
      <div>
        <h3 className="text-[12px] font-semibold text-white/80">{title}</h3>
        {description ? (
          <p className="mt-1 text-[10.5px] leading-4 text-white/35">
            {description}
          </p>
        ) : null}
      </div>
      {children}
    </section>
  );
}
