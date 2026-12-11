import Link from "next/link";
import { BrandLockup } from "@/components/brand/brand-lockup";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  onNavigate?: () => void;
  className?: string;
}

export function BrandLogo({ onNavigate, className }: BrandLogoProps) {
  return (
    <Link
      href="/office"
      onClick={onNavigate}
      aria-label="Osama Group Marketing Solutions — go to dashboard"
      className={cn(
        "group flex min-w-0 items-center rounded-xl outline-offset-4",
        className,
      )}
    >
      <BrandLockup
        priority
        className="h-[46px] w-[200px] max-w-full transition-opacity group-hover:opacity-90"
      />
    </Link>
  );
}
