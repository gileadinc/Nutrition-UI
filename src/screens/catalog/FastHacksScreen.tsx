"use client";

import { useMemo, useState } from "react";
import {
  AppliedFilters,
  QuickFilters,
  CenteredShell,
  CheckList,
  ChipGroup,
  EmptyState,
  FilterSection,
  FilterSheet,
  FitsTodayToggle,
  ListPageSkeleton,
  PageContainer,
  QuickPicks,
  RangeSlider,
  StatePanel,
} from "@/components";
import { getErrorMessage } from "@/lib/api";
import { useFilterParams, useIsDesktop } from "@/lib/hooks";
import { fitFor } from "@/lib/nutrition";
import { firstNameOf, useAppSession, useDayBudget, useAllFastHacks, useProfile } from "@/lib/store";
import {
  nearParams,
  useAskForLocation,
  usePlaceLabel,
  useUserLocation,
} from "@/lib/location";
import {
  CardsListSwitch,
  CatalogueHeader,
  CatalogueTopBlock,
  DiscoverSection,
  HackBrowse,
  MEAL_LABEL,
  MealCategoryRail,
  RestaurantsNearYou,
  ResultsGrid,
  WideHackBrowse,
  usePhoneView,
  type DiscoverItem,
  type MealCategory,
} from "@/components/Discover/Discover";
import { mealOfHack, toHackVM, type HackVM } from "./adapt";

const SORTS = [
  { value: "recommended", label: "Recommended" },
  { value: "calories", label: "Fewest calories" },
  { value: "protein", label: "Most protein" },
];

/** Goal focus chips: a hack matches when it satisfies any selected goal. */
const GOALS: Record<string, (h: HackVM) => boolean> = {
  "High protein": (h) => h.protein >= 30,
  "Lower carb": (h) => h.carbs <= 30,
  "Under 500 kcal": (h) => h.calories < 500,
};
const MEALS = [
  { value: "breakfast", label: "Breakfast", icon: "mealBreakfast" },
  { value: "lunch", label: "Lunch", icon: "mealLunch" },
  { value: "dinner", label: "Dinner", icon: "mealDinner" },
  { value: "snack", label: "Snacks", icon: "mealSnack" },
  { value: "dessert", label: "Desserts", icon: "mealDessert" },
] as const;
const DEF = { maxCalories: 1000, minProtein: 0 };
const SPARSE = 2;

interface F {
  meal: string | null;
  fitsToday: boolean;
  remainingCalories: number;
  goals: string[];
  restaurants: string[];
  maxCalories: number;
  minProtein: number;
}

const passes = (h: HackVM, f: F) =>
  !(
    (f.meal !== null && mealOfHack(h) !== f.meal) ||
    (f.fitsToday && h.calories > f.remainingCalories) ||
    h.calories > f.maxCalories ||
    h.protein < f.minProtein ||
    (f.goals.length > 0 && !f.goals.some((g) => GOALS[g]?.(h))) ||
    (f.restaurants.length > 0 && !f.restaurants.includes(h.restaurant))
  );

const summary = (parts: (string | false)[]) => parts.filter(Boolean).join(", ") || "Any";

export function FastHacksScreen() {
  const f = useFilterParams({}, ["sort", "adv"]);
  const [open, setOpen] = useState(false);
  const { coords } = useUserLocation();
  useAskForLocation();
  const near = nearParams(coords);
  const { data, error, isLoading, refresh } = useAllFastHacks(near);
  const { budget } = useDayBudget();
  const all = useMemo(() => (data?.items ?? []).map((h) => toHackVM(h)), [data]);
  const place = usePlaceLabel(coords);
  const desktop = useIsDesktop();
  const [phoneView, setPhoneView] = usePhoneView("hack_layout");
  const session = useAppSession();
  const { profile } = useProfile();
  const avatarSeed = session.isSignedIn ? (firstNameOf(profile) ?? "") : "";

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
          title="Couldn't load Fast Hacks"
          body={getErrorMessage(error)}
          primary={{ label: "Try again", onPress: refresh }}
          secondary={{ label: "Go to Home", to: "/home" }}
        />
      </CenteredShell>
    );

  const sort = f.get("sort") ?? "recommended";
  const cur: F = {
    meal: f.get("meal"),
    fitsToday: f.get("fits") === "1",
    remainingCalories: budget.calories.remaining,
    goals: f.getAll("goal"),
    restaurants: f.getAll("at"),
    maxCalories: f.getNumber("kcal", DEF.maxCalories),
    minProtein: f.getNumber("protein", DEF.minProtein),
  };
  const countWith = (o: Partial<F>) => all.filter((h) => passes(h, { ...cur, ...o })).length;
  const goalOptions = Object.keys(GOALS).map((v) => ({
    value: v,
    label: v,
    count: countWith({ goals: [...cur.goals.filter((g) => g !== v), v] }),
  }));
  const mealOptions = MEALS.map((m) => ({
    value: m.value,
    label: m.label,
    icon: m.icon,
    count: countWith({ meal: m.value }),
  }));
  const restaurantOptions = [...new Set(all.map((h) => h.restaurant).filter(Boolean))]
    .sort()
    .map((r) => ({ value: r, label: r, count: countWith({ restaurants: [r] }) }));

  const results = all
    .filter((h) => passes(h, cur))
    .sort((a, b) => {
      switch (sort) {
        case "calories":
          return a.calories - b.calories;
        case "protein":
          return b.protein - a.protein;
        default:
          return 0;
      }
    });

  const applied = [
    ...(cur.fitsToday ? [{ label: "Fits what's left", remove: () => f.set("fits", null) }] : []),
    ...cur.goals.map((g) => ({ label: g, remove: () => f.toggle("goal", g) })),
    ...cur.restaurants.map((r) => ({ label: r, remove: () => f.toggle("at", r) })),
    ...(cur.maxCalories < DEF.maxCalories
      ? [{ label: `Under ${cur.maxCalories} kcal`, remove: () => f.set("kcal", null) }]
      : []),
    ...(cur.minProtein > 0
      ? [{ label: `${cur.minProtein}g+ protein`, remove: () => f.set("protein", null) }]
      : []),
  ];
  const resetFilters = () => f.clear(["fits", "goal", "at", "kcal", "protein", "adv"]);
  const clearAll = () => f.clear();
  const sparse = applied.length > 0 && results.length > 0 && results.length <= SPARSE;

  const panel = (p: string) => (
    <>
      <FilterSection
        title="Sort By"
        summary={SORTS.find((o) => o.value === sort)?.label ?? "Recommended"}
        active={sort !== "recommended"}
        defaultOpen
      >
        <ChipGroup
          legend="Sort by"
          options={SORTS.map((o) => ({ ...o, count: -1 }))}
          selected={[sort]}
          onToggle={(v) => v !== sort && f.set("sort", v === "recommended" ? null : v)}
        />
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
            label: "Under 600 kcal",
            pressed: cur.maxCalories === 600,
            count: countWith({ maxCalories: 600 }),
            onPress: () =>
              f.setNumber("kcal", cur.maxCalories === 600 ? DEF.maxCalories : 600, DEF.maxCalories),
          },
        ]}
      />
      {restaurantOptions.length > 0 && (
        <FilterSection
          title="Restaurant"
          summary={summary([cur.restaurants.join(", ")])}
          active={cur.restaurants.length > 0}
          defaultOpen
        >
          <CheckList
            legend="Restaurant"
            noun="restaurants"
            alwaysSearch
            options={restaurantOptions}
            selected={cur.restaurants}
            onToggle={(v) => f.toggle("at", v)}
          />
        </FilterSection>
      )}
      <FilterSection
        title="Meal type"
        summary={summary([MEALS.find((m) => m.value === cur.meal)?.label ?? false])}
        active={cur.meal !== null}
        defaultOpen
      >
        <ChipGroup
          legend="Meal type"
          options={mealOptions}
          selected={cur.meal ? [cur.meal] : []}
          onToggle={(v) => f.set("meal", cur.meal === v ? null : v)}
        />
      </FilterSection>
      <FilterSection
        title="Goal focus"
        summary={summary([cur.goals.join(", ")])}
        active={cur.goals.length > 0}
        defaultOpen
      >
        <ChipGroup
          legend="Goal focus"
          options={goalOptions}
          selected={cur.goals}
          onToggle={(v) => f.toggle("goal", v)}
        />
      </FilterSection>
      <FilterSection
        title="Nutrition"
        summary={summary([
          cur.minProtein > 0 && `${cur.minProtein}g+ protein`,
          cur.maxCalories < DEF.maxCalories && `Under ${cur.maxCalories} kcal`,
        ])}
        active={cur.minProtein > 0 || cur.maxCalories < DEF.maxCalories}
      >
        <RangeSlider
          id={`${p}hack-protein`}
          label="Protein Floor"
          min={0}
          max={60}
          step={5}
          value={cur.minProtein}
          format={(v) => (v === 0 ? "Any" : `${v}g or more`)}
          onChange={(v) => f.setNumber("protein", v, DEF.minProtein)}
        />
        <RangeSlider
          id={`${p}hack-calories`}
          label="Calorie Ceiling"
          min={250}
          max={DEF.maxCalories}
          step={50}
          value={cur.maxCalories}
          format={(v) => (v >= DEF.maxCalories ? "Any" : `Under ${v} kcal`)}
          onChange={(v) => f.setNumber("kcal", v, DEF.maxCalories)}
        />
      </FilterSection>
    </>
  );

  const toItem = (h: HackVM): DiscoverItem => ({
    id: h.id,
    image: h.image,
    title: h.title,
    subtitle: h.distanceMi !== null ? `${h.restaurant} · ${h.distanceMi} mi` : h.restaurant,
    brandName: h.restaurant,
    leadingBadge: h.distanceMi !== null ? `${h.distanceMi} mi` : undefined,
    description: h.description || h.orderScript.join(" · ") || undefined,
    calories: h.calories,
    protein: h.protein,
    fit: fitFor(h, budget),
    to: `/hack/${h.id}`,
    saving: h.usual ? Math.max(0, h.usual.calories - h.calories) : undefined,
    order: h.orderScript.join(" · ") || h.description || undefined,
    orderSummary: h.orderScript.join(" · ") || undefined,
    distanceMi: h.distanceMi,
    timeOfDay: MEAL_LABEL[mealOfHack(h)],
    tags: h.tags,
  });
  const items = results.map(toItem);
  const browsing = applied.length === 0 && cur.meal === null && sort === "recommended";
  const personalised = budget.personalised;

  const hint = cur.fitsToday
    ? "Turn off “Fits what's left today” to see more options."
    : "Remove a filter or pick another meal to see more options.";

  return (
    <PageContainer className="max-w-[1728px] max-md:pt-2">
      <CatalogueTopBlock trailing={<CardsListSwitch value={phoneView} onChange={setPhoneView} />}>
        <CatalogueHeader
          title="HackThis!"
          subtitle="Real restaurant orders adjusted for your goal."
          count={results.length}
          noun="hack"
          onOpenFilters={() => setOpen(true)}
          filtersOpen={open}
          activeCount={applied.length}
          countSuffix={(n) => (n === 1 ? "Smarter order nearby" : "Smarter orders nearby")}
          searchTo="/search?scope=hacks"
          avatarSeed={avatarSeed}
        />
      </CatalogueTopBlock>
      <MealCategoryRail
        selected={cur.meal as MealCategory | null}
        onSelect={(c) => f.set("meal", c)}
        countFor={(c) => countWith({ meal: c })}
      />
      <p className="mb-3 rounded-xl border border-border-divider bg-white px-3 py-2 text-[12px] leading-4 type-meta text-text-secondary">
        <span className="type-item-title text-brand-navy">{place ?? "Near you"}</span> · Distances and wait times aren’t live.
      </p>
      <QuickFilters
        options={[
          ...(budget.personalised
            ? [{ label: "Fits what's left", selected: cur.fitsToday, count: countWith({ fitsToday: true }), onToggle: () => f.set("fits", cur.fitsToday ? null : "1") }]
            : []),
          { label: "500kcal or less", selected: cur.maxCalories === 500, count: countWith({ maxCalories: 500 }), onToggle: () => f.setNumber("kcal", cur.maxCalories === 500 ? DEF.maxCalories : 500, DEF.maxCalories) },
          { label: "30g+ protein", selected: cur.minProtein === 30, count: countWith({ minProtein: 30 }), onToggle: () => f.setNumber("protein", cur.minProtein === 30 ? DEF.minProtein : 30, DEF.minProtein) },
          // As in the design. No hack carries a wait time yet, so it can't be switched on.
          { label: "Wait ≤ 15min", selected: false, count: 0, onToggle: () => {} },
        ]}
      />
      <AppliedFilters filters={applied} onClearAll={resetFilters} />
      <div className="@container min-w-0 flex-1">
        <DiscoverSection label="All results" className="mt-4 max-md:mt-0 max-md:pb-0 max-md:pt-5">
          {results.length === 0 ? (
            <EmptyState
              icon="database"
              title="Nothing matches those filters"
              body={hint}
              action={{ label: "Clear filters", onPress: clearAll }}
            />
          ) : desktop && browsing ? (
            <WideHackBrowse items={items} place={place} personalised={personalised} />
          ) : desktop ? (
            <ResultsGrid items={items} label="Hack results" personalised={personalised} />
          ) : (
            <HackBrowse
              items={items}
              browsing={browsing}
              personalised={personalised}
              view={phoneView}
              place={place}
            />
          )}
          {sparse && (
            <div
              data-testid="sparse-note"
              className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border-divider pt-4"
            >
              <p className="text-[0.8125rem] leading-5 type-meta text-text-secondary">
                {results.length === 1
                  ? "Only one option matches."
                  : `Only ${results.length} options match.`}{" "}
                {hint}
              </p>
              <button
                type="button"
                onClick={clearAll}
                className="-mx-2 min-h-11 rounded-full px-2 text-[0.8125rem] type-button text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                Clear filters
              </button>
            </div>
          )}
        </DiscoverSection>
        {browsing && <RestaurantsNearYou items={items} place={place} />}
      </div>
      <FilterSheet
        open={open}
        onClose={() => setOpen(false)}
        label="Filter fast hacks"
        activeCount={applied.length}
        onReset={resetFilters}
        resultLabel={`Show ${results.length} ${results.length === 1 ? "result" : "results"}`}
      >
        {panel("sheet-")}
      </FilterSheet>
    </PageContainer>
  );
}
