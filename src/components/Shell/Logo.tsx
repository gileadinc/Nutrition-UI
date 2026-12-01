import { AppImage } from "@/components/AppImage";
import { cn } from "@/lib/utils";

const SIZES = {
  sm: { gap: "gap-2", height: "h-10", monogram: "h-9" },
  md: { gap: "gap-2", height: "h-12", monogram: "h-10" },
  lg: { gap: "gap-2", height: "h-16", monogram: "h-12" },
  xl: { gap: "gap-3", height: "h-32", monogram: "h-20" },
} as const;

/** Responsive webp sets in public/img/brand (rendered as `${base}-{640|1024|1600}.webp`). */
const ART = {
  logo: "/img/brand/ft-logo",
  logoReversed: "/img/brand/ft-logo-reversed",
  swoosh: "/img/brand/ft-logo-swoosh",
  swooshReversed: "/img/brand/ft-logo-swoosh-reversed",
  monogram: "/img/brand/ft-monogram",
  monogramReversed: "/img/brand/ft-monogram-reversed",
} as const;

/**
 * ForkThis! logo artwork. `mark` = the F!T monogram only; `lg`/`xl` use the swoosh wordmark;
 * `reversed` is for dark backgrounds; `decorative` hides it from assistive tech.
 */
export function Logo({
  size = "sm",
  stacked = false,
  tagline = false,
  decorative = false,
  mark = false,
  reversed = false,
  className,
}: {
  size?: keyof typeof SIZES;
  stacked?: boolean;
  tagline?: boolean;
  decorative?: boolean;
  mark?: boolean;
  reversed?: boolean;
  className?: string;
}) {
  const s = SIZES[size];
  const src = mark
    ? reversed
      ? ART.monogramReversed
      : ART.monogram
    : size === "lg" || size === "xl"
      ? reversed
        ? ART.swooshReversed
        : ART.swoosh
      : reversed
        ? ART.logoReversed
        : ART.logo;
  return (
    <span
      data-testid="logo"
      aria-hidden={decorative || undefined}
      className={cn(
        "flex text-brand-navy",
        stacked ? "flex-col items-center" : "flex-col items-start",
        s.gap,
        className,
      )}
    >
      <AppImage
        src={src}
        alt={decorative ? "" : "ForkThis!"}
        priority
        sizes="(min-width: 1024px) 320px, 200px"
        className={cn("w-auto object-contain", mark ? s.monogram : s.height)}
      />
      {tagline && (
        <span className="text-xs type-meta text-text-secondary">
          Food Delivery &amp; Cooking Companion
        </span>
      )}
    </span>
  );
}
