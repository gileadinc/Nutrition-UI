"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { getErrorMessage, nutritionApi, type NutritionResult } from "@/lib/api";
import { cn } from "@/lib/utils";
import { BTN_DARK, BTN_LIGHT, CARD, Spinner } from "./ui";

const round = (n: number | undefined | null) => (n == null || Number.isNaN(n) ? "—" : String(Math.round(n * 10) / 10));

/**
 * "Calculate from ingredients" for the recipe editor: sends the ingredient lines and servings to the
 * nutrition API, shows per-serving macros and what couldn't be counted, and lets the editor copy
 * calories / protein / carbs / fat into the form.
 */
export function NutritionCalculator({
  ingredients,
  servings,
  onApply,
  saved,
  onSaved,
}: {
  /** The last calculation, kept by the editor so it survives moving between steps. */
  saved: NutritionResult | null;
  onSaved: (result: NutritionResult | null) => void;
  /** One ingredient per line, as stored by the editor. */
  ingredients: string;
  servings: string;
  onApply: (macros: { calories: number; protein: number; carbs: number; fat: number }) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const result = saved;
  const setResult = onSaved;
  const [showRows, setShowRows] = useState(false);

  const lines = ingredients.split("\n").map((l) => l.trim()).filter(Boolean);
  const count = Number(servings);
  const servingsOk = Number.isFinite(count) && count > 0 && count <= 200;
  const blocked = lines.length === 0 ? "Add ingredients on the Recipe step first." : lines.length > 60 ? "The calculator handles up to 60 ingredients." : !servingsOk ? "Set the number of servings (1–200) on the Recipe step first." : null;

  async function calculate() {
    if (blocked || busy) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await nutritionApi.calculateRecipe({ servings: count, ingredients: lines.map((text) => ({ text })) }));
    } catch (e) {
      setResult(null);
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const estimated = result?.ingredients.some((i) => i.gramsEstimated);
  const aiRows = (result?.ingredients ?? [])
    .filter((i) => i.status === "ai_estimated")
    .map((i) => i.match?.description ?? i.input.text ?? i.input.name ?? "ingredient");
  const required = result?.attributions.filter((a) => a.required) ?? [];

  return (
    <section className={cn(CARD, "mt-4 border border-border-default")} aria-label="Calculate from ingredients">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-semibold text-text-primary">Calculate from ingredients</p>
          <p className="text-xs text-text-secondary">
            Works out calories and macros per serving from the {lines.length} ingredient{lines.length === 1 ? "" : "s"} you entered.
          </p>
        </div>
        <button type="button" onClick={() => void calculate()} disabled={!!blocked || busy} className={BTN_LIGHT}>
          {busy ? <Spinner size={14} /> : <Icon name="sparkles" size={14} />}
          {busy ? "Calculating…" : result ? "Recalculate" : "Calculate"}
        </button>
      </div>
      {blocked && <p className="mt-2 text-xs text-text-secondary">{blocked}</p>}
      {error && (
        <p role="alert" className="mt-2 text-xs text-error-ink">
          {error}
        </p>
      )}

      {result && (
        <div className="mt-4" aria-live="polite">
          <p className="text-xs font-semibold text-text-secondary">Per serving</p>
          <dl className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ["Calories", result.perServing.calories, "kcal"],
              ["Protein", result.perServing.protein, "g"],
              ["Carbs", result.perServing.carbs, "g"],
              ["Fat", result.perServing.fat, "g"],
              ["Fiber", result.perServing.fiber, "g"],
              ["Sugar", result.perServing.sugar, "g"],
              ["Sat. fat", result.perServing.saturatedFat, "g"],
              ["Sodium", result.perServing.sodium, "mg"],
            ].map(([label, value, unit]) => (
              <div key={label as string} className="rounded-lg bg-navy-soft px-3 py-2">
                <dt className="text-[11px] text-text-secondary">{label}</dt>
                <dd className="text-sm font-semibold text-text-primary">
                  {round(value as number)} <span className="text-[11px] font-normal text-text-secondary">{unit}</span>
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-1 text-[11px] text-text-secondary">
            Whole recipe: {round(result.totals.calories)} kcal · {round(result.totals.protein)} g protein · {round(result.totals.carbs)} g carbs · {round(result.totals.fat)} g fat
          </p>

          {!result.complete && result.unmatched.length > 0 && (
            <p className="mt-2 text-xs font-semibold text-accent-ink">Not counted: {result.unmatched.join(", ")}</p>
          )}
          {!result.complete && result.unmatched.length === 0 && result.notCounted.length > 0 && (
            <p className="mt-2 text-xs font-semibold text-accent-ink">Not counted: {result.notCounted.join(", ")}</p>
          )}
          {estimated && <p className="mt-1 text-xs text-text-secondary">Some amounts estimated.</p>}
          {aiRows.length > 0 && (
            <p className="mt-1 text-xs text-text-secondary">AI estimated — verify: {aiRows.join(", ")}.</p>
          )}
          {result.warnings.map((w) => (
            <p key={w} className="mt-1 text-xs text-text-secondary">
              {w}
            </p>
          ))}

          <button type="button" onClick={() => setShowRows((v) => !v)} aria-expanded={showRows} className="mt-3 text-xs type-button text-brand-navy underline">
            {showRows ? "Hide" : "Show"} ingredient breakdown ({result.coverage.matched}/{result.coverage.total} matched)
          </button>
          {showRows && (
            <ul className="mt-2 divide-y divide-border-divider text-xs">
              {result.ingredients.map((row, i) => (
                <li key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-1.5">
                  <span className="min-w-0 flex-1 text-text-primary">{row.input.text ?? row.input.name}</span>
                  <span className="text-text-secondary">
                    {row.status === "matched" || row.status === "ai_estimated"
                      ? `${row.match?.description ?? (row.status === "matched" ? "matched" : "estimate")} · ${round(row.grams)} g${row.gramsEstimated ? " (est.)" : ""} · ${round(row.nutrition?.calories)} kcal`
                      : row.status.replace(/_/g, " ")}
                  </span>
                  {row.status === "ai_estimated" && (
                    <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-ink">AI estimated — verify</span>
                  )}
                  {row.warnings?.map((w) => (
                    <span key={w} className="basis-full text-[11px] text-text-secondary">
                      {w}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          )}

          {required.map((a) => (
            <p key={a.source} className="mt-3 text-[11px] text-text-secondary">
              {a.text}
              {a.url && (
                <>
                  {" "}
                  <a href={a.url} target="_blank" rel="noreferrer" className="underline">
                    {a.name}
                  </a>
                </>
              )}
            </p>
          ))}

          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border-divider pt-3">
            <button
              type="button"
              className={BTN_DARK}
              onClick={() =>
                onApply({
                  calories: Math.round(result.perServing.calories),
                  protein: Math.round(result.perServing.protein),
                  carbs: Math.round(result.perServing.carbs),
                  fat: Math.round(result.perServing.fat),
                })
              }
            >
              Use these values
            </button>
            <span className="text-[11px] text-text-secondary">Fills calories, protein, carbs and fat above (rounded).</span>
          </div>
        </div>
      )}
    </section>
  );
}
