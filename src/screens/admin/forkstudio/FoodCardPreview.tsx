"use client";

import { AppImage } from "@/components/AppImage";
import { Icon } from "@/components/Icon";
import { RestaurantLogo } from "./RestaurantLogo";

export interface CardTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

/** The live card, as people see it in the app: photo, pills, calories and where they come from. */
export function FoodCardPreview({
  kind,
  title,
  description,
  place,
  logoUrl,
  tags,
  imageSrc,
  totals,
  ingredientCount,
  stepCount,
  nutritionPending = false,
  pendingText = "Add nutrition values to see them on this card.",
}: {
  kind: "recipes" | "fast-hacks";
  title: string;
  description: string;
  /** The restaurant of a Fast Hack. */
  place: string;
  logoUrl?: string | null;
  tags: string[];
  imageSrc?: string | null;
  totals: CardTotals;
  ingredientCount: number;
  stepCount: number;
  nutritionPending?: boolean;
  pendingText?: string;
}) {
  const hack = kind === "fast-hacks";
  const cCal = totals.carbs * 4;
  const fCal = totals.fat * 9;
  const pCal = totals.protein * 4;
  const sum = cCal + fCal + pCal;
  const carbsPct = sum > 0 ? Math.round((cCal / sum) * 100) : 0;
  const fatPct = sum > 0 ? Math.round((fCal / sum) * 100) : 0;
  const proteinPct = sum > 0 ? Math.max(0, 100 - carbsPct - fatPct) : 0;
  const pill = "rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent-ink";
  return (
    <figure aria-label="Card preview" className="m-0 w-full space-y-3.5 rounded-[28px] border border-border-default bg-white p-4 shadow-[0_10px_30px_-10px_rgba(19,31,56,0.14)]">
      <div className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-2xl bg-brand-warm-gray p-2">
        {imageSrc ? (
          <AppImage src={imageSrc} alt={title || "Dish"} className="size-full object-contain" />
        ) : (
          <div className="grid size-24 place-items-center rounded-full border border-border-divider bg-white/60 text-text-secondary">
            <Icon name="image" size={28} />
            <span className="sr-only">No photo yet</span>
          </div>
        )}
      </div>
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-brand-teal-soft px-2.5 py-0.5 text-[11px] font-semibold text-positive-ink">{hack ? "Fits" : "Recipe"}</span>
          {hack ? <span className={pill}>{place || "Restaurant not set"}</span> : tags.slice(0, 2).map((t) => <span key={t} className={pill}>{t}</span>)}
        </div>
        <RestaurantLogo name={hack ? place : "Recipe"} logoUrl={logoUrl} kind={kind} />
      </div>
      <div>
        <h3 className="truncate text-[18px] font-bold leading-tight tracking-tight text-brand-navy" title={title || "Untitled dish"}>{title || "Untitled dish"}</h3>
        {description && <p className="mt-1 line-clamp-2 break-words text-[11.5px] leading-relaxed text-text-secondary" title={description}>{description}</p>}
      </div>
      {nutritionPending ? (
        <p role="status" className="rounded-lg border border-border-default bg-[var(--admin-icon-well)] p-3 text-sm text-text-secondary">
          {pendingText}
        </p>
      ) : (
        <>
          <div className="rounded-2xl border border-border-divider bg-white px-4 py-3">
            <div className="flex items-baseline gap-1.5 tabular-nums">
              <span className="text-xl font-bold text-brand-navy">{totals.calories}</span>
              <span className="text-[11px] text-text-secondary">{hack ? "kcal per order" : "kcal per serving"}</span>
            </div>
            <div className="mt-0.5 text-[11px] text-text-secondary">
              {hack ? `${stepCount} ordering ${stepCount === 1 ? "line" : "lines"}` : `${ingredientCount} ingredients · ${stepCount} steps`}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5 tabular-nums">
            <div className="flex min-h-[120px] flex-col justify-end rounded-2xl bg-background-warm p-3.5">
              <div className="text-xl font-bold leading-none text-brand-navy">{carbsPct}%</div>
              <div className="mt-1 text-[10px] text-text-secondary">of your calories</div>
              <div className="mt-0.5 text-[11px] font-semibold text-text-primary">Carbs {totals.carbs}g</div>
            </div>
            <div className="flex flex-col gap-2.5">
              {(
                [
                  ["Fat", fatPct, totals.fat],
                  ["Protein", proteinPct, totals.protein],
                ] as const
              ).map(([label, pct, grams]) => (
                <div key={label} className="flex flex-1 flex-col justify-center rounded-2xl bg-background-warm px-3.5 py-2.5">
                  <div className="text-base font-bold leading-none text-brand-navy">{pct}%</div>
                  <div className="mt-0.5 text-[10px] text-text-secondary">of your calories</div>
                  <div className="mt-0.5 text-[11px] font-semibold text-text-primary">
                    {label} {grams}g
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </figure>
  );
}
