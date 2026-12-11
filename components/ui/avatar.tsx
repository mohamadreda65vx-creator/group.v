import { cn } from "@/lib/utils";

const tones = {
  purple:
    "border-brand-400/20 bg-gradient-to-br from-brand-600/50 to-brand-500/10 text-brand-100",
  pink: "border-accent-magenta/20 bg-gradient-to-br from-accent-magenta/45 to-accent-pink/10 text-pink-50",
  sky: "border-sky-400/20 bg-gradient-to-br from-sky-500/40 to-sky-400/10 text-sky-50",
  emerald:
    "border-emerald-400/20 bg-gradient-to-br from-emerald-500/35 to-emerald-400/10 text-emerald-50",
  neutral: "border-line-strong bg-white/[0.06] text-white/70",
} as const;

const sizes = {
  xs: "h-6 w-6 text-[9px]",
  sm: "h-8 w-8 text-[10px]",
  md: "h-9 w-9 text-[11px]",
  lg: "h-11 w-11 text-xs",
} as const;

export type AvatarTone = keyof typeof tones;

interface AvatarProps {
  initials: string;
  name: string;
  tone?: AvatarTone;
  size?: keyof typeof sizes;
  className?: string;
}

export function Avatar({
  initials,
  name,
  tone = "neutral",
  size = "sm",
  className,
}: AvatarProps) {
  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border font-semibold tracking-wide",
        tones[tone],
        sizes[size],
        className,
      )}
    >
      {initials}
    </span>
  );
}
