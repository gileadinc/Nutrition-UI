"use client";

import { AppImage } from "@/components/AppImage";
import { Icon } from "@/components/Icon";
import type { Result } from "./LogPanels";

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

const MACRO_TONE = {
  protein: "bg-navy-soft text-brand-navy",
  carbs: "bg-accent-soft text-accent-ink",
  fat: "bg-metric-teal-soft text-metric-teal",
} as const;

/**
 * The receipt for a logged meal or macros (forkthis-web `FoodReceipt`): what was added, its macro
 * split, and where today's calories stand against the goal, with Done and Undo side by side.
 */
export function FoodReceipt({
  result,
  meal,
  onDone,
}: {
  result: Result;
  meal: NonNullable<Result["meal"]>;
  onDone: () => void;
}) {
  const after = meal.before + meal.calories;
  const left = meal.goal - after;
  const byHand = meal.byHand;
  return (
    <div data-testid="log-result" data-receipt="meal" className="flex flex-col gap-3">
      <section className="overflow-hidden rounded-[24px] border border-border-divider bg-white">
        <div role="status" className="flex flex-col items-center bg-[#f7f8fa] px-4 py-4 text-center">
          <span aria-hidden className="ft-check flex size-12 items-center justify-center rounded-full bg-primary text-white">
            <Icon name="tick" size={24} color="currentColor" />
          </span>
          <p className="mt-2 text-xs type-meta text-text-secondary">{meal.timing} · Confirmed</p>
          <h3 className="mt-1 text-xl type-section-title text-brand-navy">
            {byHand ? "Macros logged" : "Food logged"}
          </h3>
        </div>

        <div className="m-3 flex items-center gap-3 rounded-2xl bg-[#f7f8fa] p-3">
          <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white text-brand-navy">
            {meal.image ? (
              <AppImage src={meal.image} alt="" sizes="56px" className="size-full object-cover" />
            ) : (
              <Icon name={byHand ? "calculator" : "forkSpoon"} size={24} color="currentColor" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="break-words text-sm type-item-title text-brand-navy">{result.title}</p>
            <p className="text-xs type-meta text-text-secondary">{meal.timing}</p>
          </div>
          <p className="shrink-0 text-right text-brand-navy">
            <span className="block text-[0.6875rem] type-meta text-text-secondary">Calories Added</span>
            <span className="text-2xl type-numeral tabular-nums">{fmt(meal.calories)}</span>
            <span className="ml-1 text-xs type-meta text-text-secondary">kcal</span>
          </p>
        </div>

        <div className="px-3">
          <p className="mb-1.5 text-xs type-item-title text-brand-navy">Macro breakdown</p>
          <ul className="grid grid-cols-3 gap-2">
            {(["protein", "carbs", "fat"] as const).flatMap((key) =>
              meal[key] === undefined
                ? []
                : [
                    <li key={key} className={`rounded-xl px-2.5 py-2 ${MACRO_TONE[key]}`}>
                      <span className="block text-lg type-numeral tabular-nums">{fmt(meal[key]!)}g</span>
                      <span className="block text-[0.6875rem] type-meta">{key}</span>
                    </li>,
                  ],
            )}
          </ul>
        </div>

        <div className="mt-3 bg-accent-soft px-4 py-3">
          <div className="flex justify-between gap-2 text-xs">
            <span className="type-item-title text-brand-navy">Today’s Calorie Goal</span>
            <span className="type-meta text-text-secondary">Goal {fmt(meal.goal)} kcal</span>
          </div>
          <div className="mt-2 flex items-end justify-between gap-2">
            <p className="text-brand-navy">
              <span className="block text-[0.6875rem] type-meta text-text-secondary">Total logged</span>
              <span className="text-sm tabular-nums">
                {fmt(meal.before)} → {fmt(after)} kcal
              </span>
            </p>
            <p className="text-right text-accent-ink">
              <span className="block text-[0.6875rem] type-meta text-text-secondary">
                {left >= 0 ? "Remaining today" : "Over goal"}
              </span>
              <span className="text-lg type-numeral tabular-nums">{fmt(Math.abs(left))} kcal</span>
            </p>
          </div>
        </div>
      </section>

      <div
        data-slot="receipt-actions"
        className={`grid gap-2 ${result.undo ? "grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]" : "grid-cols-1"}`}
      >
        <button
          type="button"
          data-variant="primary"
          onClick={onDone}
          className="ft-button flex h-14 items-center justify-center rounded-full bg-primary text-base type-button text-white hover:bg-primary-hover"
        >
          Done
        </button>
        {result.undo && (
          <button
            type="button"
            data-variant="secondary"
            onClick={result.undo}
            className="ft-button flex h-14 items-center justify-center gap-1.5 rounded-full border border-border-default bg-white text-sm type-button text-primary"
          >
            <Icon name="undo" size={16} color="currentColor" />
            Undo
          </button>
        )}
      </div>
    </div>
  );
}
