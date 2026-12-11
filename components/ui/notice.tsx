import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

type NoticeTone = "info" | "success" | "warning" | "danger";

const styles: Record<NoticeTone, string> = {
  info: "border-sky-400/20 bg-sky-500/[0.06] text-sky-100/80",
  success: "border-emerald-400/20 bg-emerald-500/[0.06] text-emerald-100/80",
  warning: "border-amber-400/20 bg-amber-500/[0.06] text-amber-100/80",
  danger: "border-rose-400/20 bg-rose-500/[0.06] text-rose-100/80",
};

const icons = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: XCircle,
};

export function Notice({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: NoticeTone;
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  const Icon = icons[tone];
  return (
    <div
      role={tone === "danger" || tone === "warning" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-[10.5px] leading-5",
        styles[tone],
        className,
      )}
    >
      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div className={cn(title && "mt-0.5 opacity-80")}>{children}</div>
      </div>
    </div>
  );
}

export function DemoNotice({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.035] px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.12em] text-white/35",
        className,
      )}
    >
      <span className="h-1 w-1 rounded-full bg-brand-300/70" aria-hidden="true" />
      Demo data · no external services
    </p>
  );
}
