"use client";

import { useMemo, useState } from "react";
import {
  AppliedFilters,
  QuickFilters,
  CategoryPills,
  CenteredShell,
  ChipGroup,
  EmptyState,
  FilterSection,
  FilterSheet,
  FitsTodayToggle,
  Icon,
  ListPageSkeleton,
  PageContainer,
  QuickPicks,
  RangeSlider,
  StatePanel,
  matchesGroups,
  replaceInGroup,
  groupOf,
} from "@/components";
import { SELECTED_CHIP } from "@/components/styles";
import { useFilterParams, useIsDesktop } from "@/lib/hooks";
import { Link } from "@/lib/nav";
import { useCustomRecipes } from "@/lib/store/customRecipes";
import { RECIPE_FILTER, dietaryMatch, fitFor } from "@/lib/nutrition";
import {
  firstNameOf,
  useAppSession,
  useDayBudget,
  useHome,
  useProfile,
  useAllRecipes,
} from "@/lib/store";
import { getErrorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  CardGrid,
  CardsListSwitch,
  CatalogueHeader,
  CatalogueTopBlock,
  DiscoverSection,
  MEAL_LABEL,
  MealCategoryRail,
  RecipeBrowse,
  ResultList,
  ResultsGrid,
  WideRecipeBrowse,
  usePhoneView,
  type DiscoverItem,
  type MealCategory,
} from "@/components/Discover/Discover";
import { MyRecipesSection } from "@/components/Discover/MyRecipes";
import { toRecipeVM, type RecipeVM } from "./adapt";

const SORTS = [
  { value: "recommended", label: "Recommended" },
  { value: "quickest", label: "Quickest" },
  { value: "calories", label: "Fewest calories" },
  { value: "protein", label: "Most protein" },
  { value: "simplest", label: "Fewest ingredients" },
];

const GROUPS: Record<string, string[]> = {
  diet: [RECIPE_FILTER.highProtein, RECIPE_FILTER.underCalories, RECIPE_FILTER.veggie],
  effort: [RECIPE_FILTER.quickEasy, RECIPE_FILTER.mealPrep],
};
const MEALS = ["breakfast", "lunch", "dinner", "snack", "dessert"] as const;
/** `maxIngredients` at DEF means "Any" (no limit); the filter only applies below it. */
const DEF = { maxMinutes: 999, maxCalories: 800, minProtein: 0, maxIngredients: 12 };
const SPARSE = 2;

interface F {
  fitsToday: boolean;
  remainingCalories: number;
  category: string | null;
  tags: string[];
  maxMinutes: number;
  maxCalories: number;
  minProtein: number;
  maxIngredients: number;
}

const passes = (r: RecipeVM, f: F) =>
  !(
    (f.fitsToday && r.calories > f.remainingCalories) ||
    (f.category !== null && r.category !== f.category) ||
    (r.minutes > 0 && r.minutes > f.maxMinutes) ||
    r.calories > f.maxCalories ||
    r.protein < f.minProtein ||
    (f.maxIngredients < DEF.maxIngredients && r.ingredients.length > f.maxIngredients) ||
    !matchesGroups(GROUPS, f.tags, r.tags)
  );

const summary = (parts: (string | false)[]) => parts.filter(Boolean).join(", ") || "Any";

export function RecipesScreen() {
  const f = useFilterParams({}, ["sort", "adv"]);
  const [open, setOpen] = useState(false);
  const { data, error, isLoading, refresh } = useAllRecipes();
  const { profile } = useProfile();
  const session = useAppSession();
  const home = useHome();
  const desktop = useIsDesktop();
  const [phoneView, setPhoneView] = usePhoneView("cook_layout");
  const avatarSeed = session.isSignedIn ? (firstNameOf(profile) ?? "") : "";
  const { budget } = useDayBudget();
  const prefs = profile?.dietaryPreferences ?? [];
  const allergies = profile?.allergies ?? [];

  const all = useMemo(() => (data?.items ?? []).map(toRecipeVM), [data]);
  const mine = useCustomRecipes();

  if (isLoading && !data)
    return (
      <PageContainer className="max-w-[1728px]">
        <ListPageSkeleton />
      </PageContainer>
    );
  if (error && !data)
    return (
      <CenteredShell>
        <StatePanel
          icon="alert"
          tone="error"
          title="Couldn't load recipes"
          body={getErrorMessage(error)}
          primary={{ label: "Try again", onPress: refresh }}
          secondary={{ label: "Go to Home", to: "/home" }}
        />
      </CenteredShell>
    );

  const sort = f.get("sort") ?? "recommended";
  const cur: F = {
    fitsToday: f.get("fits") === "1",
    remainingCalories: budget.calories.remaining,
    category: f.get("meal"),
    tags: f.getAll("tag"),
    maxMinutes: f.getNumber("mins", DEF.maxMinutes),
    maxCalories: f.getNumber("kcal", DEF.maxCalories),
    minProtein: f.getNumber("protein", DEF.minProtein),
    maxIngredients: f.getNumber("items", DEF.maxIngredients),
  };
  const countWith = (o: Partial<F>) => all.filter((r) => passes(r, { ...cur, ...o })).length;
  const dietOptions = GROUPS.diet.map((v) => ({
    value: v,
    label: v,
    count: countWith({ tags: replaceInGroup(GROUPS, cur.tags, v) }),
  }));
  const dietSelected = cur.tags.filter((t) => groupOf(GROUPS, t) === "diet");

  const results = all
    .filter((r) => passes(r, cur))
    .sort((a, b) => {
      switch (sort) {
        case "quickest":
          return a.minutes - b.minutes;
        case "calories":
          return a.calories - b.calories;
        case "protein":
          return b.protein - a.protein;
        case "simplest":
          return a.ingredients.length - b.ingredients.length;
        default:
          return dietaryMatch.matchScore(b, prefs) - dietaryMatch.matchScore(a, prefs);
      }
    });

  const applied = [
    ...(cur.fitsToday ? [{ label: "Fits what's left", remove: () => f.set("fits", null) }] : []),
    ...cur.tags.map((t) => ({ label: t, remove: () => f.toggle("tag", t) })),
    ...(cur.maxCalories < DEF.maxCalories
      ? [{ label: `Under ${cur.maxCalories} kcal`, remove: () => f.set("kcal", null) }]
      : []),
    ...(cur.minProtein > 0
      ? [{ label: `${cur.minProtein}g+ protein`, remove: () => f.set("protein", null) }]
      : []),
    ...(cur.maxMinutes < DEF.maxMinutes
      ? [{ label: `Ready in ${cur.maxMinutes} min or less`, remove: () => f.set("mins", null) }]
      : []),
    ...(cur.maxIngredients < DEF.maxIngredients
      ? [
          {
            label: `${cur.maxIngredients} ingredients or fewer`,
            remove: () => f.set("items", null),
          },
        ]
      : []),
  ];
  const filterKeys = ["fits", "tag", "kcal", "protein", "items", "mins", "adv"];
  const resetFilters = () => f.clear(filterKeys);
  const clearAll = () => f.clear();
  const sparse = applied.length > 0 && results.length > 0 && results.length <= SPARSE;

  const panel = (p: string) => (
    <>
      <FilterSection
        title="Meal type"
        summary={summary([cur.category || false])}
        active={cur.category !== null}
      >
        <CategoryPills
          selected={cur.category}
          onSelect={(c) => f.set("meal", c)}
          counts={{
            all: countWith({ category: null }),
            ...Object.fromEntries(MEALS.map((m) => [m, countWith({ category: m })])),
          }}
        />
      </FilterSection>
      <FilterSection
        title="Sort By"
        summary={SORTS.find((o) => o.value === sort)?.label ?? SORTS[0].label}
        active={sort !== SORTS[0].value}
      >
        <div className="flex flex-wrap gap-2">
          {SORTS.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={sort === o.value}
              onClick={() => f.set("sort", o.value === "recommended" ? null : o.value)}
              className={cn(
                "tap-44 relative flex h-10 items-center rounded-full border px-3.5 text-[13px] transition-colors",
                sort === o.value
                  ? cn(SELECTED_CHIP, "type-button")
                  : "type-button-secondary border-border-default bg-white text-text-primary hover:border-text-neutral-400",
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
      </FilterSection>
      <FitsTodayToggle
        checked={cur.fitsToday}
        count={countWith({ fitsToday: true })}
        remaining={budget.calories.remaining}
        over={budget.calories.over}
        goal={budget.calories.goal}
        onChange={(on) => f.set("fits", on ? "1" : null)}
      />
      <QuickPicks
        options={[
          {
            label: "30g+ protein",
            pressed: cur.minProtein === 30,
            count: countWith({ minProtein: 30 }),
            onPress: () => f.setNumber("protein", cur.minProtein === 30 ? 0 : 30, DEF.minProtein),
          },
          {
            label: "Under 500 kcal",
            pressed: cur.maxCalories === 500,
            count: countWith({ maxCalories: 500 }),
            onPress: () =>
              f.setNumber("kcal", cur.maxCalories === 500 ? DEF.maxCalories : 500, DEF.maxCalories),
          },
          {
            label: "8 ingredients or fewer",
            pressed: cur.maxIngredients === 8,
            count: countWith({ maxIngredients: 8 }),
            onPress: () =>
              f.setNumber(
                "items",
                cur.maxIngredients === 8 ? DEF.maxIngredients : 8,
                DEF.maxIngredients,
              ),
          },
        ]}
      />
      <FilterSection
        title="Diet & Goals"
        summary={summary([dietSelected.join(", ")])}
        active={dietSelected.length > 0}
        defaultOpen
      >
        <ChipGroup
          legend="Diet & goals"
          options={dietOptions}
          selected={cur.tags}
          onToggle={(v) => f.toggle("tag", v)}
        />
      </FilterSection>
      <FilterSection
        title="Nutrition & Shopping"
        summary={summary([
          cur.minProtein > 0 && `${cur.minProtein}g+ protein`,
          cur.maxCalories < DEF.maxCalories && `Under ${cur.maxCalories} kcal`,
          cur.maxIngredients < DEF.maxIngredients && `${cur.maxIngredients} ingredients or fewer`,
        ])}
        active={
          cur.minProtein > 0 ||
          cur.maxCalories < DEF.maxCalories ||
          cur.maxIngredients < DEF.maxIngredients
        }
      >
        <RangeSlider
          id={`${p}recipe-protein`}
          label="Protein Floor"
          min={0}
          max={50}
          step={5}
          value={cur.minProtein}
          format={(v) => (v === 0 ? "Any" : `${v}g or more`)}
          onChange={(v) => f.setNumber("protein", v, DEF.minProtein)}
        />
        <RangeSlider
          id={`${p}recipe-calories`}
          label="Calorie Ceiling"
          min={200}
          max={DEF.maxCalories}
          step={50}
          value={cur.maxCalories}
          format={(v) => (v >= DEF.maxCalories ? "Any" : `Under ${v} kcal`)}
          onChange={(v) => f.setNumber("kcal", v, DEF.maxCalories)}
        />
        <RangeSlider
          id={`${p}max-ingredients`}
          label="Shopping Load"
          min={3}
          max={DEF.maxIngredients}
          step={1}
          value={cur.maxIngredients}
          format={(v) => (v >= DEF.maxIngredients ? "Any" : `${v} ingredients or fewer`)}
          onChange={(v) => f.setNumber("items", v, DEF.maxIngredients)}
        />
      </FilterSection>
      {allergies.length > 0 && (
        <p className="my-4 rounded-xl bg-missed-dose-surface p-3 text-onb-meta type-meta text-text-primary">
          Recipes that conflict with your {allergies.length === 1 ? "allergy" : "allergies"} or diet
          are hidden. We can&apos;t confirm any recipe is free of {allergies.length === 1 ? "it" : "them"}, so
          check the ingredients yourself.
        </p>
      )}
    </>
  );

  const toItem = (r: RecipeVM): DiscoverItem => ({
    id: r.id,
    image: r.image,
    title: r.title,
    subtitle: r.time ? `${r.time} · ${r.badge}` : r.badge,
    description: r.description || undefined,
    calories: r.calories,
    protein: r.protein,
    fit: fitFor(r, budget),
    to: `/recipes/${r.id}`,
    timeOfDay: MEAL_LABEL[(r.category.toLowerCase() as MealCategory)] ?? undefined,
    tags: r.tags,
  });
  const items = results.map(toItem);
  const browsing = applied.length === 0 && cur.category === null && sort === "recommended";
  const personalised = budget.personalised;
  const recommendedIds = (home.signedIn.data?.recommendations.recipes ?? []).map((r) => r.id);
  const myRecipes = session.isSignedIn ? mine : [];

  const hint = cur.fitsToday
    ? "Turn off “Fits what's left today” or allow more time to see more recipes."
    : "Remove a filter or pick another meal to see the full catalogue.";

  return (
    <PageContainer className="max-w-[1728px] max-md:pt-2">
      <CatalogueTopBlock trailing={<CardsListSwitch value={phoneView} onChange={setPhoneView} />}>
        <CatalogueHeader
          title="CookThis!"
          subtitle="Delicious, healthy meals to hit your goals."
          count={results.length}
          noun="recipe"
          onOpenFilters={() => setOpen(true)}
          filtersOpen={open}
          activeCount={applied.length}
          searchTo="/search?scope=recipes"
          avatarSeed={avatarSeed}
          actions={
            <Link
              to="/recipes/new"
              aria-label="New recipe"
              className="tap-44 relative hidden h-11 items-center justify-center gap-1.5 rounded-xl bg-brand-navy px-2 text-[0.8125rem] type-button text-white md:flex md:h-10 md:gap-2 md:px-3"
            >
              <Icon name="plusSign" size={14} color="currentColor" />
              <span className="hidden md:inline">New recipe</span>
            </Link>
          }
        />
      </CatalogueTopBlock>
      <MealCategoryRail
        selected={cur.category as MealCategory | null}
        onSelect={(c) => f.set("meal", c)}
        countFor={(c) => countWith({ category: c })}
      />
      <QuickFilters
        options={[
          ...(budget.personalised
            ? [{ label: "Fits what's left", selected: cur.fitsToday, count: countWith({ fitsToday: true }), onToggle: () => f.set("fits", cur.fitsToday ? null : "1") }]
            : []),
          { label: "500kcal or less", selected: cur.maxCalories === 500, count: countWith({ maxCalories: 500 }), onToggle: () => f.setNumber("kcal", cur.maxCalories === 500 ? DEF.maxCalories : 500, DEF.maxCalories) },
          { label: "30g+ protein", selected: cur.minProtein === 30, count: countWith({ minProtein: 30 }), onToggle: () => f.setNumber("protein", cur.minProtein === 30 ? DEF.minProtein : 30, DEF.minProtein) },
          { label: "Quick & easy", selected: cur.tags.includes(RECIPE_FILTER.quickEasy), count: countWith({ tags: [...cur.tags, RECIPE_FILTER.quickEasy] }), onToggle: () => f.toggle("tag", RECIPE_FILTER.quickEasy) },
        ]}
      />
      <AppliedFilters filters={applied} onClearAll={resetFilters} />
      <div className="@container min-w-0 flex-1">
        <DiscoverSection label="Recipe results" className="mt-4 max-md:mt-0 max-md:pb-0 max-md:pt-5">
          {results.length === 0 ? (
            <EmptyState
              icon="search"
              title="No recipes match that"
              body={hint}
              action={{ label: "Clear filters", onPress: clearAll }}
            />
          ) : desktop && browsing ? (
            <WideRecipeBrowse
              items={items}
              recommendedIds={recommendedIds}
              personalised={personalised}
              mine={<MyRecipesSection recipes={myRecipes} flat />}
            />
          ) : desktop ? (
            <ResultsGrid items={items} label="Recipes" personalised={personalised} />
          ) : browsing ? (
            <RecipeBrowse
              items={items}
              recommendedIds={recommendedIds}
              personalised={personalised}
              view={phoneView}
              mine={<MyRecipesSection recipes={myRecipes} flat />}
              onHighProtein={() => {
                f.setMany({ protein: "30", sort: "protein" });
                window.scrollTo({ top: 0 });
              }}
            />
          ) : phoneView === "list" ? (
            <ResultList items={items} personalised={personalised} label="Recipes" />
          ) : (
            <div className="pt-3.5">
              <CardGrid items={items} personalised={personalised} label="Recipes" />
            </div>
          )}
          {sparse && (
            <div
              data-testid="sparse-note"
              className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border-divider pt-4"
            >
              <p className="text-onb-meta type-meta text-text-secondary">
                {results.length === 1
                  ? "Only one recipe matches."
                  : `Only ${results.length} recipes match.`}{" "}
                {hint}
              </p>
              <button
                type="button"
                onClick={clearAll}
                className="-mx-2 min-h-11 rounded-full px-2 text-onb-meta type-button text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                Clear filters
              </button>
            </div>
          )}
        </DiscoverSection>
      </div>
      <FilterSheet
        open={open}
        onClose={() => setOpen(false)}
        label="Filter recipes"
        activeCount={applied.length}
        onReset={resetFilters}
        resultLabel={`Show ${results.length} ${results.length === 1 ? "recipe" : "recipes"}`}
      >
        {panel("sheet-")}
      </FilterSheet>
    </PageContainer>
  );
}
