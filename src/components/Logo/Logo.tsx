import { Logo as BrandLogo } from "@/components/Shell/Logo";

export interface LogoProps {
  /** Render only the F!T monogram. */
  mark?: boolean;
  /** Compact size (quiz header). */
  small?: boolean;
  /** Reversed artwork for use over dark photos. */
  light?: boolean;
  className?: string;
}

/** Older call sites' API, drawn with the shared brand artwork. */
export function Logo({ mark = false, small = false, light = false, className }: LogoProps) {
  return <BrandLogo size={small ? "sm" : "md"} mark={mark} reversed={light} className={className} />;
}
