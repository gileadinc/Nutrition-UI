import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { AppImage } from "@/components/AppImage";

/**
 * Composable food card. Usage:
 *
 *   <ProductCard>
 *     <ProductCardImage src="/img/..." sizes="252px" />
 *     <ProductCardContent>
 *       <ProductCardTitle>..</ProductCardTitle>
 *       <ProductCardSubtitle>..</ProductCardSubtitle>
 *       <ProductCardMetric>..</ProductCardMetric>
 *     </ProductCardContent>
 *   </ProductCard>
 *
 * Most screens should use the higher-level <FoodCard>.
 */
export function ProductCard({
  className,
  elevated = true,
  foodSurface = false,
  children,
  ...rest
}: { elevated?: boolean; foodSurface?: boolean } & ComponentPropsWithoutRef<"article">) {
  return (
    <article
      data-slot="product-card"
      className={cn(
        "group/card relative flex flex-col overflow-hidden rounded-[18px] border border-border-default/[0.82]",
        foodSurface ? "bg-food-card-surface" : "bg-white",
        elevated &&
          "shadow-food-card hover:shadow-card-hover has-[a:focus-visible]:shadow-card-hover",
        className,
      )}
      {...rest}
    >
      {children}
    </article>
  );
}

export function ProductCardImage({
  src,
  sizes,
  className,
  imageClassName,
  fit,
  fade = false,
  foodSurface = fade,
  fallback,
  children,
}: {
  src?: string | null;
  sizes?: string;
  className?: string;
  imageClassName?: string;
  /** `cover` (default) = full-bleed; `contain` = inset, for art that must not be cropped. */
  fit?: "contain" | "cover";
  /** Soft transition into the matching card surface, for stacked food photos. */
  fade?: boolean;
  foodSurface?: boolean;
  /** Shown when there is no `src`. */
  fallback?: ReactNode;
  children?: ReactNode;
}) {
  // Photos fill the card by default, including the shipped plates with their own white backdrop.
  const mode = fit ?? "cover";
  return (
    <div
      data-slot="product-card-image"
      className={cn(
        "relative shrink-0 overflow-hidden",
        foodSurface ? "bg-food-card-surface" : "bg-food-photo-bg",
        className,
      )}
    >
      {src ? (
        <AppImage
          src={
            // These have a larger cut for filling a card.
            src.startsWith("/img/dishes-2026-11/")
              ? src.replace(/(-thumb|-detail)?$/, "-detail")
              : src
          }
          alt=""
          sizes={sizes}
          className={cn(
            mode === "cover"
              ? "absolute inset-0 size-full object-cover"
              : "absolute left-1/2 top-1/2 h-[72%] w-[78%] -translate-x-1/2 -translate-y-1/2 object-contain",
            imageClassName,
          )}
        />
      ) : (
        fallback
      )}
      {fade && src && (
        <span
          aria-hidden="true"
          data-slot="product-card-fade"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-3 bg-[linear-gradient(to_bottom,transparent,var(--color-food-card-surface))]"
        />
      )}
      {children}
    </div>
  );
}

export function ProductCardBadge({
  position = "start",
  className,
  children,
}: {
  position?: "start" | "end";
  className?: string;
  children?: ReactNode;
}) {
  return (
    <span
      data-slot="product-card-badge"
      className={cn(
        "absolute top-[10px] flex h-[22px] items-center rounded-full px-2 text-[12px] type-meta leading-none tracking-[-0.495px]",
        position === "start" ? "left-[10px]" : "right-[10px]",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function ProductCardContent({
  className,
  children,
  foodSurface = false,
}: {
  foodSurface?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div
      data-slot="product-card-content"
      className={cn(
        "flex min-h-0 flex-1 flex-col",
        foodSurface ? "bg-food-card-surface" : "bg-white",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function ProductCardTitle({
  as: Tag = "h3",
  className,
  children,
}: {
  as?: ElementType;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <Tag
      data-slot="product-card-title"
      className={cn("line-clamp-2 type-item-title text-text-primary", className)}
    >
      {children}
    </Tag>
  );
}

export function ProductCardSubtitle({
  className,
  children,
}: {
  className?: string;
  children?: ReactNode;
}) {
  return (
    <p
      data-slot="product-card-subtitle"
      className={cn("food-card-subtext type-meta text-text-neutral-500", className)}
    >
      {children}
    </p>
  );
}

export function ProductCardMetric({
  className,
  children,
}: {
  className?: string;
  children?: ReactNode;
}) {
  return (
    <p
      data-slot="product-card-metric"
      className={cn("min-w-0 truncate type-meta text-brand-navy", className)}
    >
      {children}
    </p>
  );
}
