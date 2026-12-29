"use client";

import { cn } from "@/lib/utils";
import { Link } from "@/lib/nav";
import { fallbackFoodImage } from "@/lib/foodImages";
import { fitsToday, type Fit } from "@/lib/nutrition/budget";
import { BrandMark, hasBrandMark } from "./BrandMark";
import { ProductCardBadge, ProductCardImage } from "./ProductCard";

/** What a dish card shows (forkthis-web `DiscoverItem`). */
export interface DishItem {
  id: string;
  image?: string | null;
  title: string;
  /** The venue, for a hack. */
  brandName?: string;
  /** Distance, over the photo's top-left. Only shown for a venue's dish. */
  leadingBadge?: string;
  /** Two lines on what it is. */
  description?: string;
  calories: number;
  protein: number;
  fit?: Fit;
  to: string;
}

const DISTANCE_BADGE = "border border-text-primary/[0.08] bg-white text-text-primary";
const POSITIVE_BADGE = "bg-positive text-positive-ink";

/**
 * The one card for HackThis! and CookThis! (forkthis-web `DishCard`): photo with the distance top
 * left and "Fits" top right, the title, two lines of description, calories and protein, and the
 * restaurant's logo on the right edge. A recipe has no distance and no logo. `row` is the same
 * content with the photo on the left; `compact` is the phone Home rail's small card. Saving lives on
 * the detail pages, so the cards carry no heart.
 */
export function DishCard({
  item,
  layout = "stack",
  personalised = true,
  highlight = false,
  sizes = "(min-width: 1280px) 22rem, (min-width: 768px) 20rem, 252px",
}: {
  item: DishItem;
  layout?: "stack" | "row" | "compact";
  /** Without a target of the person's own, nothing is said to fit. */
  personalised?: boolean;
  highlight?: boolean;
  sizes?: string;
}) {
  const row = layout === "row";
  const mark = item.brandName && hasBrandMark(item.brandName) ? item.brandName : undefined;
  const distance = item.brandName ? item.leadingBadge : undefined;
  const fits = personalised && !!item.fit && fitsToday(item.fit);
  const image = item.image || fallbackFoodImage(item.title);

  if (layout === "compact") {
    const pill = distance ?? (!item.brandName && fits ? "Fits" : null);
    return (
      <article
        data-slot="product-card"
        className="relative flex min-w-0 h-full flex-col overflow-hidden rounded-[14px] border border-border-default bg-food-card-surface shadow-food-card motion-safe:transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-card-hover has-[a:focus-visible]:shadow-card-hover"
      >
        <ProductCardImage src={image} fade fit="cover" sizes={sizes} className="aspect-square w-full">
          {pill && (
            <span className="absolute left-1.5 top-1.5 flex items-center rounded-full bg-accent-soft px-[7px] py-[3px] text-[0.625rem] font-medium leading-3 tracking-[-0.2px] text-accent-ink">
              {pill}
            </span>
          )}
        </ProductCardImage>
        <div
          className={cn(
            "flex min-w-0 flex-1 flex-col px-2 pt-1.5",
            item.brandName ? "pb-2" : "pb-3",
          )}
        >
          <h3 className="min-w-0">
            <Link
              to={item.to}
              title={item.title}
              className="food-card-title min-h-[1.2em] text-sm type-display leading-[1.2] tracking-[-0.3px] text-text-primary after:absolute after:inset-0 after:rounded-[14px] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus"
            >
              {item.title}
            </Link>
          </h3>
          <p
            aria-hidden={!item.description || undefined}
            className="food-card-subtext mt-1 text-[0.6875rem] type-meta leading-[1.3] text-text-secondary"
          >
            {item.description || ""}
          </p>
          <p
            data-slot="product-card-metric"
            className="mt-1 text-[0.6875rem] type-meta leading-4 tabular-nums text-text-secondary"
          >
            {item.calories} kcal · {item.protein}g protein
          </p>
          {item.brandName && (
            <div className="mt-1.5 flex min-h-[1.375rem] items-center gap-1.5">
              {mark && <BrandMark restaurant={mark} />}
              <span className="min-w-0 truncate text-[0.6875rem] type-meta text-text-secondary">
                {item.brandName}
              </span>
            </div>
          )}
        </div>
      </article>
    );
  }

  return (
    <article
      data-slot="product-card"
      className={cn(
        "relative flex h-full min-w-0 overflow-hidden rounded-[18px] border bg-food-card-surface shadow-food-card motion-safe:transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-card-hover has-[a:focus-visible]:shadow-card-hover",
        row ? "flex-row" : "flex-col",
        highlight ? "border-accent" : "border-border-default",
      )}
    >
      <ProductCardImage
        src={image}
        fade={!row}
        foodSurface
        sizes={row ? "128px" : sizes}
        className={row ? "w-[36%] max-w-32 self-stretch" : "aspect-square w-full"}
      >
        {distance && (
          <ProductCardBadge className={cn(DISTANCE_BADGE, row && "left-1.5 top-1.5")}>
            {distance}
          </ProductCardBadge>
        )}
        {fits && !row && (
          <ProductCardBadge position="end" className={POSITIVE_BADGE}>
            Fits
          </ProductCardBadge>
        )}
      </ProductCardImage>

      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col",
          row ? "px-3 py-2.5 md:px-4 md:py-3" : "px-3 pb-3 pt-2 md:px-4 md:pb-4 md:pt-3",
        )}
      >
        {fits && row && (
          <span
            className={cn(
              "mb-1 self-end rounded-full px-2 py-px text-[0.6875rem] type-button",
              POSITIVE_BADGE,
            )}
          >
            Fits
          </span>
        )}
        <h3 className="min-w-0 pt-0.5">
          <Link
            to={item.to}
            title={item.title}
            className="food-card-title text-[1.0625rem] type-display leading-5 text-text-primary after:absolute after:inset-0 after:rounded-[18px] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus"
          >
            {item.title}
          </Link>
        </h3>
        {item.description && (
          <p className="food-card-subtext mt-1 text-[0.75rem] type-meta leading-4 text-text-secondary">
            {item.description}
          </p>
        )}
        <div className="mt-1.5 flex flex-wrap items-start justify-between gap-2">
          <p
            data-slot="product-card-metric"
            className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-xs type-meta leading-4 tabular-nums text-text-secondary"
          >
            <span className="whitespace-nowrap">{item.calories} kcal</span>
            <span aria-hidden className="text-text-neutral-500">
              ·
            </span>
            <span className="whitespace-nowrap">{item.protein}g protein</span>
          </p>
          {mark && <BrandMark restaurant={mark} size="md" />}
          {item.brandName &&
            (mark ? (
              <span className="sr-only">{item.brandName}</span>
            ) : (
              <span
                className="min-w-0 max-w-[42%] truncate text-right text-xs type-meta text-text-secondary"
                title={item.brandName}
              >
                {item.brandName}
              </span>
            ))}
        </div>
      </div>
    </article>
  );
}
