"use client";

/** The meal flow of the quick log sheet: when you ate, then what, then how much. */

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { PrimaryButton } from "@/components/Button";
import { ProductCardImage } from "@/components/Cards/ProductCard";
import {
  MEAL_TYPES,
  mealApi,
  PORTION_STEPS,
  portionGlyph,
  portionLabel,
  portionText,
  gramsText,
  scaleMacros,
  type MealLabel,
} from "@/lib/nutrition";
import { toast, useFastHacks, useRecipes, useRequireAccount, useTrackingActions } from "@/lib/store";
import { recipeNutrition, useCustomRecipes } from "@/lib/store/customRecipes";
import { dayCalories, useTrackDays } from "@/lib/track";
import { cn } from "@/lib/utils";
import { mealOfHack, toRecipeVM } from "@/screens/catalog/adapt";
import { Footer, type Result } from "./LogPanels";

const MEAL_ICON: Record<MealLabel, IconName> = {
  Breakfast: "mealBreakfast",
  Lunch: "mealLunch",
  Dinner: "mealDinner",
  Snack: "apple",
};
const RECOMMENDED = 8;
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const mealForNow = (): MealLabel => {
  const h = new Date().getHours();
  return h < 11 ? "Breakfast" : h < 15 ? "Lunch" : h < 21 ? "Dinner" : "Snack";
};

interface Food {
  key: string;
  title: string;
  source: string;
  image: string;
  calories: number;
  protein: number;
  carbs: number | null;
  fat: number | null;
  carbsEstimated?: boolean;
  fatEstimated?: boolean;
  category: string;
  sourceType: "fast_hack" | "recipe" | "custom";
  sourceItemId: string | null;
}

function useFoods(): { foods: Food[]; loading: boolean } {
  const hacks = useFastHacks({ limit: 30 });
  const recipes = useRecipes({ limit: 30 });
  const mine = useCustomRecipes();
  const foods = useMemo<Food[]>(
    () => [
      ...(hacks.data?.items ?? []).map((h) => {
        const source = String(h.restaurantName ?? h.restaurant ?? "Fast hack");
        return {
          key: `hack-${h.id}`,
          title: h.title,
          source,
          image: h.imageUrl ?? "",
          calories: Math.round(h.calories ?? 0),
          protein: Math.round(h.protein ?? 0),
          carbs: Math.round(Number(h.carbs ?? 0)),
          fat: Math.round(Number(h.fat ?? 0)),
          category: mealOfHack({ title: h.title, description: String(h.description ?? "") }),
          sourceType: "fast_hack" as const,
          sourceItemId: h.id,
        };
      }),
      ...(recipes.data?.items ?? []).map((r) => {
        const vm = toRecipeVM(r);
        return {
          key: `recipe-${r.id}`,
          title: r.title,
          source: vm.time || "Recipe",
          image: vm.image,
          calories: Math.round(r.calories),
          protein: Math.round(r.protein),
          carbs: vm.carbsKnown ? Math.round(vm.carbs) : null,
          fat: vm.fatKnown ? Math.round(vm.fat) : null,
          carbsEstimated: vm.carbsEstimated,
          fatEstimated: vm.fatEstimated,
          category: vm.category.toLowerCase(),
          sourceType: "recipe" as const,
          sourceItemId: r.id,
        };
      }),
      ...mine.map((r) => {
        const n = recipeNutrition(r).perServing;
        return {
          key: `mine-${r.id}`,
          title: r.title,
          source: "My recipe",
          image: r.photo ?? "",
          calories: Math.round(n.calories),
          protein: Math.round(n.protein),
          carbs: Math.round(n.carbs),
          fat: Math.round(n.fat),
          category: "",
          sourceType: "custom" as const,
          sourceItemId: null,
        };
      }),
    ],
    [hacks.data, recipes.data, mine],
  );
  return { foods, loading: hacks.isLoading || recipes.isLoading };
}

const plate = (
  <span className="absolute inset-0 grid place-items-center">
    <Icon name="forkSpoon" size={24} color="var(--color-text-secondary)" />
  </span>
);

export function MealPanel({
  initialMeal,
  report,
}: {
  initialMeal: string | null;
  report: (r: Result) => void;
}) {
  const { days } = useTrackDays(7);
  const today = days[days.length - 1];
  const eaten = today ? dayCalories(today) : 0;
  const goal = today?.calorieGoal ?? 2100;
  const left = Math.max(0, goal - eaten);
  const { foods, loading } = useFoods();
  const [query, setQuery] = useState("");
  const [meal, setMeal] = useState<MealLabel>(
    (initialMeal && MEAL_TYPES.find((m) => m.toLowerCase() === initialMeal.toLowerCase())) || mealForNow(),
  );
  const [picked, setPicked] = useState<Food | null>(null);

  /** What was logged in the last week, newest first, one of each. */
  const recents = useMemo(() => {
    const seen = new Set<string>();
    const out: Food[] = [];
    for (const m of days.flatMap((d) => d.meals).sort((a, b) => b.loggedAt.localeCompare(a.loggedAt))) {
      const title = m.title.toLowerCase();
      if (seen.has(title) || out.length === 6) continue;
      seen.add(title);
      out.push({
        key: `recent-${title}`,
        title: m.title,
        source: "Logged before",
        image: foods.find((f) => f.title.toLowerCase() === title)?.image ?? "",
        calories: Math.round(m.calories),
        protein: Math.round(m.protein),
        carbs: Math.round(m.carbs),
        fat: Math.round(m.fat),
        category: "",
        sourceType: "custom",
        sourceItemId: null,
      });
    }
    return out;
  }, [days, foods]);

  const slot = meal.toLowerCase();
  const inSlot = (f: Food) => f.category === slot || (slot === "snack" && f.category === "dessert");
  const rank = (a: Food, b: Food) =>
    Number(b.calories <= left) - Number(a.calories <= left) || b.protein - a.protein;
  const exact = foods.filter(inSlot).sort(rank);
  const backup =
    exact.length < RECOMMENDED
      ? foods.filter((f) => !inSlot(f)).sort(rank).slice(0, RECOMMENDED - exact.length)
      : [];
  const recommended = [...exact, ...backup].slice(0, RECOMMENDED);
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (f: Food) => terms.every((t) => `${f.title} ${f.source}`.toLowerCase().includes(t));
  const results = [...recents.filter(matches), ...[...foods].sort(rank).filter(matches)].slice(0, 30);

  if (picked)
    return (
      <PortionStep
        food={picked}
        meal={meal}
        eaten={eaten}
        goal={goal}
        report={report}
        onBack={() => setPicked(null)}
      />
    );

  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label="Meal timing" className="grid grid-cols-4 gap-1.5">
        {MEAL_TYPES.map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={meal === m}
            onClick={() => setMeal(m)}
            className={cn(
              "flex min-h-[65px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-xl border-2 px-0.5 text-center text-[11px] type-button leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-focus sm:min-h-[84px] sm:text-sm",
              meal === m
                ? "border-brand-navy bg-navy-soft text-brand-navy"
                : "border-border-default bg-white text-text-primary hover:bg-navy-soft",
            )}
          >
            <Icon name={MEAL_ICON[m]} size={23} color="currentColor" />
            {m}
          </button>
        ))}
      </div>
      <label className="flex h-[52px] items-center gap-3 rounded-full border border-border-default bg-white px-4 focus-within:border-focus">
        <Icon name="search" size={18} color="var(--color-text-secondary)" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search any food or meal"
          aria-label="Search food"
          className="min-w-0 flex-1 bg-transparent text-sm text-text-primary outline-none placeholder:text-text-neutral-500"
        />
      </label>

      {terms.length === 0 ? (
        recommended.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-text-secondary">
            {loading ? "Loading meals…" : "No meals to suggest yet. Search above."}
          </p>
        ) : (
          <section aria-label={`Best fits for ${slot}`} className="min-w-0 space-y-2">
            <div>
              <h3 className="text-sm type-section-title text-brand-navy">Best fits for {slot}</h3>
              {backup.length > 0 && (
                <p className="mt-0.5 text-xs type-meta text-text-secondary">Meal picks and other food ideas</p>
              )}
            </div>
            <ul className="flex snap-x snap-proximity gap-3 overflow-x-auto overscroll-x-contain pb-2 [scrollbar-width:thin]">
              {recommended.map((f) => (
                <li key={f.key} className="min-w-0 shrink-0 basis-[44%] snap-start sm:basis-[26%]">
                  <button
                    type="button"
                    onClick={() => setPicked(f)}
                    aria-label={`${f.title}, ${f.calories} kcal, ${f.protein}g protein`}
                    className="flex h-full w-full flex-col overflow-hidden rounded-xl border border-border-divider bg-white text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
                  >
                    <span className="relative block w-full">
                      <ProductCardImage src={f.image || null} sizes="250px" className="aspect-[4/3] w-full" fallback={plate} />
                    </span>
                    <span className="flex flex-1 flex-col gap-1.5 px-3 pb-3 pt-2.5">
                      <span className="line-clamp-2 min-h-10 text-sm leading-5 type-item-title text-text-primary">
                        {f.title}
                      </span>
                      <span className="mt-auto text-xs leading-4 text-text-secondary">
                        {f.calories} kcal · {f.protein}g
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )
      ) : (
        <section aria-label="Food results" className="min-w-0">
          <h3 className="mb-1.5 flex items-center justify-between gap-2 text-sm type-section-title text-brand-navy">
            Search results<span className="text-xs type-meta text-text-secondary">{results.length}</span>
          </h3>
          {results.length === 0 ? (
            <p className="py-5 text-center text-sm type-meta text-text-secondary">
              No food found for “{query.trim()}”. Try a food name or restaurant.
            </p>
          ) : (
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3">
              {results.map((f) => (
                <li key={f.key} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => setPicked(f)}
                    className="flex h-full min-h-[72px] w-full min-w-0 items-center gap-2.5 rounded-xl border border-border-default bg-white p-2 text-left transition-colors hover:bg-navy-soft focus-visible:outline-2 focus-visible:outline-focus"
                  >
                    <span className="relative block size-14 shrink-0 overflow-hidden rounded-lg">
                      <ProductCardImage src={f.image || null} sizes="56px" className="size-14" fallback={plate} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 block text-base leading-5 type-item-title text-text-primary">
                        {f.title}
                      </span>
                      <span className="block truncate text-xs type-meta text-text-secondary">{f.source}</span>
                      <span className="block text-xs type-meta text-text-secondary">
                        {f.calories} kcal · {f.protein}g protein
                      </span>
                    </span>
                    <Icon name="chevronRight" size={16} color="var(--color-brand-navy)" className="shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

/** How much did you have, with what it adds shown before you commit. */
function PortionStep({
  food,
  meal,
  eaten,
  goal,
  report,
  onBack,
}: {
  food: Food;
  meal: MealLabel;
  eaten: number;
  goal: number;
  report: (r: Result) => void;
  onBack: () => void;
}) {
  const requireAccount = useRequireAccount();
  const { log, remove } = useTrackingActions();
  const [servings, setServings] = useState<number>(1);
  const [busy, setBusy] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  const scaled = scaleMacros(food, servings);

  const submit = async () => {
    if (busy || !requireAccount("Tracking")) return;
    setBusy(true);
    try {
      const entry = await log({
        mealType: mealApi(meal),
        sourceType: food.sourceType,
        ...(food.sourceItemId ? { sourceItemId: food.sourceItemId } : {}),
        calories: scaled.calories,
        protein: scaled.protein,
        carbs: scaled.carbs ?? undefined,
        fat: scaled.fat ?? undefined,
        notes: servings === 1 ? food.title : `${food.title} · ${portionText(servings)}`,
      });
      report({
        title: food.title,
        hero: { value: fmt(scaled.calories), unit: "kcal" },
        chips: [meal, `${scaled.protein} g protein`],
        progress: { value: eaten + scaled.calories, goal, label: `of ${fmt(goal)} kcal today` },
        meal: {
          timing: meal,
          calories: scaled.calories,
          protein: scaled.protein,
          carbs: scaled.carbs ?? undefined,
          fat: scaled.fat ?? undefined,
          image: food.image,
          before: eaten,
          goal,
        },
        undo: () => void remove(entry.entryId),
      });
    } catch {
      toast.error("That did not log", { body: "Nothing was added. Please try again." });
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-border-divider p-2.5 sm:gap-5 sm:p-4">
        <span className="relative block h-[104px] w-[100px] shrink-0 overflow-hidden rounded-xl sm:h-[148px] sm:w-[176px]">
          <ProductCardImage src={food.image || null} sizes="180px" className="size-full" fallback={plate} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="mb-1 text-xs type-meta text-text-secondary">{meal}</p>
          <h3
            ref={title}
            tabIndex={-1}
            className="break-words text-lg leading-6 type-section-title text-brand-navy outline-none sm:text-2xl sm:leading-7"
          >
            {food.title}
          </h3>
          <p className="mt-1 break-words text-xs type-meta text-text-secondary sm:text-sm">{food.source}</p>
          <button type="button" onClick={onBack} className="mt-1 min-h-11 text-[13px] type-button text-primary">
            Choose something else
          </button>
        </div>
      </div>
      <section className="space-y-2" aria-label="Portion size">
        <h4 className="text-sm type-section-title text-brand-navy">How much did you have?</h4>
        <div role="radiogroup" aria-label="Serving" className="grid grid-cols-4 gap-2">
          {PORTION_STEPS.map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={servings === p}
              aria-label={portionLabel(p)}
              onClick={() => setServings(p)}
              className={cn(
                "flex min-h-[64px] flex-col items-center justify-center gap-0.5 rounded-xl border-2 transition-colors focus-visible:outline-2 focus-visible:outline-focus",
                servings === p
                  ? "border-brand-navy bg-navy-soft text-brand-navy"
                  : "border-border-default bg-white text-text-primary hover:bg-navy-soft",
              )}
            >
              <span className="text-[20px] tabular-nums">{portionGlyph(p)}</span>
              <span aria-hidden className="text-[12px] tabular-nums opacity-80">
                {fmt(food.calories * p)} kcal
              </span>
            </button>
          ))}
        </div>
      </section>
      <div aria-live="polite" className="rounded-2xl border border-border-divider bg-white px-4 py-4 text-center">
        <p>
          <span className="text-[32px] leading-none type-numeral tabular-nums tracking-[-1px] text-brand-navy">
            {fmt(scaled.calories)}
          </span>
          <span className="ml-1 text-[15px] type-meta text-text-secondary">kcal</span>
        </p>
        <p className="mt-2 text-[13px] type-meta tabular-nums text-text-secondary">
          {scaled.protein}g protein · Carbs {gramsText(scaled.carbs, food.carbsEstimated)} · Fat{" "}
          {gramsText(scaled.fat, food.fatEstimated)}
        </p>
        <p className="mt-1 text-[12px] type-meta tabular-nums text-text-secondary">
          After logging: {fmt(eaten + scaled.calories)} / {fmt(goal)} kcal
        </p>
      </div>
      <Footer>
        <PrimaryButton label="Log meal" disabled={busy} onPress={() => void submit()} />
      </Footer>
    </div>
  );
}
