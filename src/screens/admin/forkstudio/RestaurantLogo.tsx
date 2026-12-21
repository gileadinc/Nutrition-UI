"use client";

import { AppImage } from "@/components/AppImage";
import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";

/**
 * The restaurant's mark for a Fast Hack, or a cooking pot for a recipe. Uses the restaurant's own
 * `logoUrl` when it has one, otherwise its initials, so no third-party marks are drawn here.
 */
export function RestaurantLogo({
  name,
  logoUrl,
  kind,
  size = "md",
}: {
  name: string;
  logoUrl?: string | null;
  kind: "recipes" | "fast-hacks";
  size?: "sm" | "md";
}) {
  const box = size === "sm" ? "size-6 rounded-md" : "size-8 rounded-xl";
  if (kind === "recipes") {
    return (
      <span className={cn(box, "grid shrink-0 place-items-center border border-accent-ink/25 bg-accent-soft text-accent-ink")} title="Home recipe">
        <Icon name="chefHat" size={size === "sm" ? 13 : 16} />
        <span className="sr-only">Home recipe</span>
      </span>
    );
  }
  if (logoUrl) {
    return (
      <span className={cn(box, "block shrink-0 overflow-hidden border border-border-default bg-white")} title={name}>
        <AppImage src={logoUrl} alt={name ? `${name} logo` : ""} className="size-full object-contain" />
      </span>
    );
  }
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <span className={cn(box, "grid shrink-0 place-items-center bg-navy-soft text-[10px] font-bold text-brand-navy")} title={name || "Restaurant"}>
      {initials || <Icon name="restaurant" size={size === "sm" ? 12 : 15} />}
      <span className="sr-only">{name || "Restaurant not set"}</span>
    </span>
  );
}
