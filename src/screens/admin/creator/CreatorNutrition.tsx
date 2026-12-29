"use client";

import { useState } from "react";
import { getErrorMessage, nutritionApi, type NutritionResult } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "../primitives";
import { SideSheet } from "../SideSheet";
import { FIELD } from "../ui";
import { MacroWarning } from "../EditorScreen";
import { Card, Labelled } from "./steps";

export type Macro = "calories" | "protein" | "carbs" | "fat";

export const MACROS: [Macro, string, string][] = [
  ["calories", "Calories", "kcal"],
  ["protein", "Protein", "g"],
  ["carbs", "Carbs", "g"],
  ["fat", "Fat", "g"],
];

const whole = (n: number | undefined | null) => (n == null || Number.isNaN(n) ? 0 : Math.round(n));

function Stats({ values }: { values: Record<Macro, string | number> }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {MACROS.map(([key, label, unit]) => (
        <div key={key} className="rounded-xl bg-[var(--admin-icon-well)] px-3 py-2">
          <p className="text-lg font-bold text-brand-navy">{values[key] || "—"}</p>
          <p className="text-[11px] text-text-secondary">{key === "calories" ? unit : `${unit} ${label.toLowerCase()}`}</p>
        </div>
      ))}
    </div>
  );
}

/** "Nutrition per serving": calculate from measured ingredients, or type the values. */
export function CreatorNutrition({
  values,
  onChange,
  onApply,
  ingredients,
  onAddIngredients,
  servings,
  onServings,
  result,
  onResult,
  manual,
  onManual,
  disabled,
  compact,
}: {
  /** One "Generate macros" button, as the recipe design has it. */
  compact?: boolean;
  values: Record<Macro, string>;
  onChange: (key: Macro, value: string) => void;
  onApply: (values: Record<Macro, number>) => void;
  /** One measured ingredient per line. */
  ingredients: string;
  onAddIngredients: () => void;
  servings: string;
  onServings: (value: string) => void;
  result: NutritionResult | null;
  onResult: (result: NutritionResult | null) => void;
  manual: boolean;
  onManual: (open: boolean) => void;
  disabled: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [about, setAbout] = useState(false);
  const lines = ingredients.split("\n").map((l) => l.trim()).filter(Boolean);
  const count = Number(servings);
  const servingsOk = Number.isFinite(count) && count > 0 && count <= 200;
  const hasSaved = MACROS.some(([k]) => Number(values[k]) > 0);

  async function calculate() {
    setBusy(true);
    setError(null);
    try {
      onResult(await nutritionApi.calculateRecipe({ servings: count, ingredients: lines.map((text) => ({ text })) }));
    } catch (e) {
      onResult(null);
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const aiRows = (result?.ingredients ?? [])
    .filter((i) => i.status === "ai_estimated")
    .map((i) => i.match?.description ?? i.input.text ?? i.input.name ?? "ingredient");
  const notCounted = result && !result.complete ? (result.unmatched.length ? result.unmatched : result.notCounted) : [];

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const next = await nutritionApi.calculateRecipe({
        servings: servingsOk ? count : 1,
        ingredients: lines.map((text) => ({ text })),
      });
      onResult(next);
      onApply({
        calories: whole(next.perServing.calories),
        protein: whole(next.perServing.protein),
        carbs: whole(next.perServing.carbs),
        fat: whole(next.perServing.fat),
      });
    } catch (e) {
      onResult(null);
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const sheets = (
    <>
      {manual && (
        <SideSheet title="Enter nutrition values" onClose={() => onManual(false)}>
          <div className="grid grid-cols-2 gap-3">
            {MACROS.map(([key, label, unit]) => (
              <Labelled key={key} label={`${label} (${unit})`} htmlFor={`f-${key}`}>
                <input id={`f-${key}`} type="number" min={0} inputMode="decimal" value={values[key]} placeholder="0" onChange={(e) => onChange(key, e.target.value)} className={FIELD} />
              </Labelled>
            ))}
          </div>
          <MacroWarning values={values} />
          <div className="mt-5 flex justify-end">
            <Button onClick={() => onManual(false)}>Done</Button>
          </div>
        </SideSheet>
      )}
      {about && (
        <SideSheet title="About these values" onClose={() => setAbout(false)}>
          <p className="text-sm text-text-secondary">
            Estimates come from the ForkThis nutrition service, matched from your ingredient lines. They are approximate: check the
            food, preparation, portion size and anything left out before using them.
          </p>
        </SideSheet>
      )}
    </>
  );

  if (compact) {
    const notCountedNow = notCounted.join(", ");
    return (
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-default bg-[var(--admin-icon-well)] p-3">
          <Button variant="ghost" icon="sparkles" loading={busy} disabled={disabled || !lines.length || lines.length > 60} onClick={() => void generate()}>
            Generate macros
          </Button>
          <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
            <label htmlFor="f-servings">Servings</label>
            <input id="f-servings" type="number" min={1} max={200} value={servings} placeholder="1" onChange={(e) => onServings(e.target.value)} className={cn(FIELD, "w-20")} />
            <Button variant="ghost" size="sm" disabled={disabled} onClick={() => onManual(true)}>
              Enter values yourself
            </Button>
          </div>
        </div>
        {error && (
          <p role="alert" className="text-xs text-error-ink">
            {error}
          </p>
        )}
        {notCountedNow && <p className="text-xs font-semibold text-accent-ink">Not counted: {notCountedNow}</p>}
        {aiRows.length > 0 && <p className="text-xs text-text-secondary">AI estimated — verify: {aiRows.join(", ")}.</p>}
        {hasSaved && <MacroWarning values={values} />}
        {sheets}
      </div>
    );
  }

  return (
    <Card
      title="Nutrition per serving"
      hint="Calculate from the ingredients, or enter values you already have."
      aside={
        <Button variant="ghost" size="sm" aria-label="About these values" onClick={() => setAbout(true)}>
          About
        </Button>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-default bg-[var(--admin-icon-well)] px-3 py-2.5">
        <div>
          <p className="text-[13px] font-semibold text-brand-navy">
            {lines.length ? `${lines.length} ${lines.length === 1 ? "ingredient" : "ingredients"}` : "Add measured ingredients"}
          </p>
          <p className="text-xs text-text-secondary">
            {lines.length ? "Amounts make the estimate more accurate." : "Add an amount for at least one ingredient to calculate an estimate."}
          </p>
        </div>
        <Button variant="secondary" size="sm" disabled={disabled} onClick={onAddIngredients}>
          {lines.length ? "Edit ingredients" : "Add ingredients"}
        </Button>
      </div>

      <Labelled label="Number of servings" htmlFor="f-servings">
        <div className="flex flex-wrap items-center gap-2">
          <input id="f-servings" type="number" min={1} max={200} value={servings} placeholder="1" onChange={(e) => onServings(e.target.value)} className={cn(FIELD, "w-28")} />
          {["1", "2", "4"].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={servings === n}
              onClick={() => onServings(n)}
              className={cn("size-8 rounded-lg text-xs font-semibold", servings === n ? "bg-primary text-white" : "bg-[var(--admin-icon-well)] text-brand-navy")}
            >
              {n}
            </button>
          ))}
          <Button size="sm" loading={busy} disabled={disabled || !lines.length || lines.length > 60 || !servingsOk} onClick={() => void calculate()}>
            Get nutrition values
          </Button>
        </div>
      </Labelled>

      {error && (
        <p role="alert" className="text-xs text-error-ink">
          {error}
        </p>
      )}

      {result && (
        <div className="flex flex-col gap-2" aria-live="polite">
          <Stats
            values={{
              calories: whole(result.perServing.calories),
              protein: whole(result.perServing.protein),
              carbs: whole(result.perServing.carbs),
              fat: whole(result.perServing.fat),
            }}
          />
          {notCounted.length > 0 && <p className="text-xs font-semibold text-accent-ink">Not counted: {notCounted.join(", ")}</p>}
          {result.ingredients.some((i) => i.gramsEstimated) && <p className="text-xs text-text-secondary">Some amounts estimated.</p>}
          {aiRows.length > 0 && <p className="text-xs text-text-secondary">AI estimated — verify: {aiRows.join(", ")}.</p>}
          {result.warnings.map((w) => (
            <p key={w} className="text-xs text-text-secondary">
              {w}
            </p>
          ))}
          <div>
            <Button
              size="sm"
              disabled={disabled}
              onClick={() =>
                onApply({
                  calories: whole(result.perServing.calories),
                  protein: whole(result.perServing.protein),
                  carbs: whole(result.perServing.carbs),
                  fat: whole(result.perServing.fat),
                })
              }
            >
              Use these values
            </Button>
          </div>
          {result.attributions
            .filter((a) => a.required)
            .map((a) => (
              <p key={a.source} className="text-[11px] text-text-secondary">
                {a.text}{" "}
                {a.url && (
                  <a href={a.url} target="_blank" rel="noreferrer" className="underline">
                    {a.name}
                  </a>
                )}
              </p>
            ))}
        </div>
      )}

      {hasSaved && (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold text-text-secondary">Saved values</p>
          <Stats values={values} />
          <MacroWarning values={values} />
        </div>
      )}

      <div>
        <Button variant="ghost" size="sm" disabled={disabled} onClick={() => onManual(true)}>
          Enter or edit values yourself
        </Button>
      </div>

      {sheets}
    </Card>
  );
}
