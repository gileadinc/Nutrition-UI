import { AppImage } from "@/components/AppImage";
import { Icon } from "@/components/Icon";

/** Restaurant logo images (forkthis-web `RestaurantBrandMark`). */
const RESTAURANT_LOGOS: Record<string, string> = {
  Chipotle: "/img/figma-2026-10/6af96",
  "Domino's": "/img/figma-2026-10/3ac09",
  Sweetgreen: "/img/figma-2026-10/c3fa9",
  "Chick-fil-A": "/img/figma-2026-10/254b8",
  "Panera Bread": "/img/figma-2026-10/2c9a3",
  Subway: "/img/restaurants/subway-mark",
};

/** Restaurants shown as a single letter tile. */
const RESTAURANT_LETTERS: Record<string, string> = {};

/** True when we have a brand mark for this restaurant name. */
export const hasBrandMark = (name: string) =>
  name in RESTAURANT_LOGOS || name in RESTAURANT_LETTERS;

/**
 * Representative colors sampled from the bundled marks above, for
 * brand-adjacent card tints only (forkthis-web `restaurantBrandAccent`).
 * Never use these as app theme colors.
 */
const BRAND_ACCENTS: Record<string, string> = {
  Chipotle: "#AD2419",
  "Domino's": "#026490",
  Sweetgreen: "#E6FF55",
  "Chick-fil-A": "#DC1932",
  "Panera Bread": "#586C1D",
  Subway: "#028A3A",
};

/** A light tint of the restaurant's brand color, for a card's logo row background. */
export const brandAccentTint = (restaurant: string): string | undefined => {
  const accent = BRAND_ACCENTS[restaurant];
  return accent ? `color-mix(in srgb, ${accent} 9%, white)` : undefined;
};

const TILE =
  "flex size-[22px] shrink-0 items-center justify-center overflow-hidden rounded-[8px] border border-border-default bg-white";
const TILE_MD =
  "flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-[9px] border border-border-default bg-white";
const TILE_LG =
  "flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border-default bg-white";

/** 22px restaurant logo tile. Renders nothing for unknown restaurants. */
export function BrandMark({
  restaurant,
  initialFallback = false,
  letterFallback = false,
  size = "sm",
}: {
  restaurant: string;
  /** Unknown restaurants get a tile with their first letter. */
  letterFallback?: boolean;
  /** `md` = 28px tile (dish cards), `lg` = 40px tile. */
  size?: "sm" | "md" | "lg";
  /** Show the site's restaurant icon when there is no logo on file. */
  initialFallback?: boolean;
}) {
  const logo = RESTAURANT_LOGOS[restaurant];
  const letter = RESTAURANT_LETTERS[restaurant];
  const large = size === "lg";
  const tile = large ? TILE_LG : size === "md" ? TILE_MD : TILE;
  if (logo) {
    return (
      <span
        title={restaurant}
        data-testid={`restaurant-brand-mark-${restaurant}`}
        className={`${tile} ${large ? "p-1" : "p-[3px]"}`}
      >
        <AppImage
          src={logo}
          alt=""
          sizes={large ? "44px" : "22px"}
          className="size-full object-contain"
        />
      </span>
    );
  }
  if (letter) {
    return (
      <span
        title={restaurant}
        data-testid={`restaurant-brand-mark-${restaurant}`}
        className={`${tile} ${large ? "text-[18px]" : "text-[12px]"} type-meta leading-none text-text-secondary`}
      >
        {letter}
      </span>
    );
  }
  if (letterFallback && restaurant.trim()) {
    return (
      <span
        title={restaurant}
        data-testid={`restaurant-brand-mark-${restaurant}`}
        className={`${tile} ${large ? "text-[18px]" : "text-[12px]"} type-meta leading-none text-text-secondary`}
      >
        {restaurant.trim().charAt(0).toUpperCase()}
      </span>
    );
  }
  if (initialFallback) {
    return (
      <span title={restaurant} data-testid={`restaurant-brand-mark-${restaurant}`} className={tile}>
        <Icon name="restaurant" size={large ? 20 : 14} color="var(--color-text-secondary)" />
      </span>
    );
  }
  return null;
}
