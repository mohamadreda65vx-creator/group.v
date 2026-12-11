import Image from "next/image";
import { cn } from "@/lib/utils";

/** Official asset supplied by the client in public/brand/. */
export const BRAND_LOGO_SRC =
  "/brand/597931833_122103347811159683_7836266682482185834_n.jpg";

/**
 * Renders the official square lockup through a wide, centre-cropped window.
 * The image itself is untouched: `object-cover` scales it uniformly and hides
 * the empty square margins above and below the wordmark.
 */
export function BrandLockup({
  className,
  priority = false,
  alt = "Osama Group — Marketing Solutions",
}: {
  className?: string;
  priority?: boolean;
  alt?: string;
}) {
  return (
    <span className={cn("relative block overflow-hidden", className)}>
      <Image
        src={BRAND_LOGO_SRC}
        alt={alt}
        fill
        priority={priority}
        sizes="(max-width: 1024px) 200px, 260px"
        className="object-cover"
      />
    </span>
  );
}
