"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  BentoCell,
  BentoGrid,
  EmptyState,
  FilterChips,
  FoodCard,
  RatingBadge,
  GuestFeatureGate,
  Icon,
  ListingHeader,
  PageContainer,
  PrimaryButton,
  Rail,
  SectionHeader,
  Skeleton,
} from "@/components";
import { SECTION_TITLE } from "@/components/styles";
import { profileApi } from "@/lib/api";
import { useIsLg, useScrollToTopOnMount } from "@/lib/hooks";
import { Link, useSearchParams } from "@/lib/nav";
import { fitFor, GOAL_LABEL, type Budget } from "@/lib/nutrition";
import {
  firstNameOf,
  invalidate,
  startGuestSession,
  useActivity,
  useAppSession,
  useDayBudget,
  useFastHacks,
  useHome,
  useProfile,
  useRecipes,
  useSaved,
} from "@/lib/store";
import { HOME, UI } from "@/content";
import { nearParams, useAskForLocation, usePlaceLabel, useUserLocation } from "@/lib/location";
import { cn } from "@/lib/utils";
import { useLogSheet } from "@/components/Track/LogSheet";
import { toHackVM, toRecipeVM, type HackVM, type RecipeVM } from "./adapt";

const EAT_OUT_CHIPS = [
  "All",
  "Under 500 calories",
  "High protein",
  "Nearby",
  "Ready in 15 min",
  "Vegetarian",
  "Low carb",
];
const COOK_CHIPS = [
  "All",
  "High protein",
  "Lower calorie",
  "Quick meals",
  "Easy prep",
  "Meal prep",
  "Vegetarian",
  "Low carb",
];

const hackMatches = (h: HackVM, chip: string) => {
  switch (chip) {
    case "High protein":
      return h.protein >= 30;
    case "Under 500 calories":
      return h.calories < 500;
    case "Vegetarian":
      return h.tags.includes("Vegan");
    case "Low carb":
      return h.carbs <= 35;
    case "Nearby":
      return h.distanceMi != null && h.distanceMi <= 2;
    case "Ready in 15 min":
      return h.tags.includes("Quick") || h.tags.includes("Quick & Easy");
    default:
      return true;
  }
};
const recipeMatches = (r: RecipeVM, chip: string) => {
  switch (chip) {
    case "High protein":
      return r.tags.includes("High Protein");
    case "Lower calorie":
      return r.tags.includes("Under 500 kcal");
    case "Quick meals":
      return r.tags.includes("Quick & Easy");
    case "Easy prep":
      return r.minutes <= 20;
    case "Meal prep":
      return r.tags.includes("Meal Prep");
    case "Vegetarian":
      return r.tags.includes("Veggie");
    case "Low carb":
      return r.carbs <= 30;
    default:
      return true;
  }
};

const TOUR = HOME.tour;
const TOUR_KEY = "forkthis.homeTourDone";
const tourDone = () => {
  try {
    return window.localStorage.getItem(TOUR_KEY) === "1";
  } catch {
    return false;
  }
};

function FirstRunTour({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusedStep = useRef(-1);
  const item = TOUR[step];
  const last = step === TOUR.length - 1;
  // Move focus to the step title whenever the step changes.
  useEffect(() => {
    if (focusedStep.current === step) return;
    focusedStep.current = step;
    headingRef.current?.focus({ preventScroll: true });
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <section
      role="dialog"
      aria-modal="false"
      aria-labelledby="first-run-tour-title"
      className="panel fixed inset-x-4 bottom-[76px] z-40 p-5 md:inset-x-auto md:bottom-6 md:right-6 md:w-[24rem]"
    >
      <p className="text-[13px] type-meta text-text-secondary">
        Quick tour · Step {step + 1} of {TOUR.length}
      </p>
      <h2
        id="first-run-tour-title"
        ref={headingRef}
        tabIndex={-1}
        className="mt-1.5 text-lg type-section-title text-brand-navy outline-none"
      >
        {item.title}
      </h2>
      <p className="mt-2 type-meta text-[13px] leading-5 text-text-secondary">{item.body}</p>
      <div className="mt-5 flex items-center gap-2">
        <button
          type="button"
          onClick={onClose}
          className="h-11 rounded-full px-3 text-sm type-button-secondary text-text-secondary hover:bg-navy-soft"
        >
          Skip tour
        </button>
        <span className="flex-1" />
        {step > 0 && (
          <button
            type="button"
            onClick={() => setStep(step - 1)}
            className="h-11 rounded-full px-3 text-sm type-button-secondary text-brand-navy hover:bg-navy-soft"
          >
            Back
          </button>
        )}
        <PrimaryButton
          size="medium"
          label={last ? "Done" : "Next"}
          className="h-11 w-auto px-5"
          onPress={() => (last ? onClose() : setStep(step + 1))}
        />
      </div>
    </section>,
    document.body,
  );
}

const RING_VB = 104;
const RING_STROKE = 9;
const RING_C = RING_VB / 2;
/** Three concentric rings, widest (calories) to narrowest (water). */
const RING_RADII = { calories: 47, protein: 36, water: 25 };

const fmtNum = (n: number) => Math.round(n).toLocaleString("en-US");

/** Today's progress: concentric calories/protein/water rings plus an eaten/burned breakdown. */
function TodayProgress({ budget, burned }: { budget: Budget; burned: number }) {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setSettled(true)));
    return () => cancelAnimationFrame(id);
  }, []);
  const frac = (consumed: number, goal: number) =>
    goal === 0 ? 0 : Math.min(1, Math.max(0, consumed / goal));
  const rings = [
    {
      key: "calories",
      r: RING_RADII.calories,
      frac: frac(budget.calories.consumed, budget.calories.goal),
      color: "var(--accent-orange)",
    },
    {
      key: "protein",
      r: RING_RADII.protein,
      frac: frac(budget.protein.consumed, budget.protein.goal),
      color: "var(--navy-500)",
    },
    {
      key: "water",
      r: RING_RADII.water,
      frac: frac(budget.water.consumed, budget.water.goal),
      color: "var(--teal-500)",
    },
  ];
  const eaten = budget.calories.consumed + burned;
  const remaining =
    budget.calories.consumed > budget.calories.goal
      ? `${fmtNum(budget.calories.consumed - budget.calories.goal)} kcal over goal`
      : budget.calories.goal - budget.calories.consumed <= 0
        ? "Goal reached"
        : `${fmtNum(budget.calories.goal - budget.calories.consumed)} kcal remaining today`;
  return (
    <div className="panel px-4 pb-4 pt-4 md:px-5">
      <h2 className={cn(SECTION_TITLE, "truncate")}>Today&apos;s Progress</h2>
      <div className="mt-4 flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] uppercase tracking-[0.08em] type-meta text-text-secondary">
            Net calories
          </p>
          <p className="mt-1 text-[22px] leading-7 type-numeral tabular-nums text-brand-navy">
            {fmtNum(budget.calories.consumed)} / {fmtNum(budget.calories.goal)}{" "}
            <span style={{ color: "var(--accent-orange)" }}>kcal</span>
          </p>
          <p className="mt-0.5 text-[13px] type-meta text-text-secondary">{remaining}</p>
          <ul className="mt-3 flex flex-col gap-1.5">
            <li className="flex items-center gap-2 text-[13px] type-meta text-text-primary">
              <span
                aria-hidden
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: "var(--navy-500)" }}
              />
              Protein {fmtNum(budget.protein.consumed)}/{fmtNum(budget.protein.goal)}g
            </li>
            <li className="flex items-center gap-2 text-[13px] type-meta text-text-primary">
              <span
                aria-hidden
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: "var(--teal-500)" }}
              />
              Water {fmtNum(budget.water.consumed)}/{fmtNum(budget.water.goal)} oz
            </li>
          </ul>
          <p className="mt-3 text-[12px] leading-4 type-meta text-text-secondary">
            {fmtNum(eaten)} eaten · {fmtNum(burned)} burned = {fmtNum(budget.calories.consumed)} net
            kcal
          </p>
        </div>
        <span aria-hidden className="relative block size-[104px] shrink-0">
          <svg viewBox={`0 0 ${RING_VB} ${RING_VB}`} className="absolute inset-0 size-full">
            {rings.map((ring) => {
              const circ = 2 * Math.PI * ring.r;
              return (
                <g key={ring.key}>
                  <circle
                    cx={RING_C}
                    cy={RING_C}
                    r={ring.r}
                    fill="none"
                    stroke={ring.color}
                    strokeOpacity={0.16}
                    strokeWidth={RING_STROKE}
                  />
                  <circle
                    cx={RING_C}
                    cy={RING_C}
                    r={ring.r}
                    fill="none"
                    stroke={ring.color}
                    strokeWidth={RING_STROKE}
                    strokeLinecap="round"
                    strokeDasharray={`${circ * ring.frac * (settled ? 1 : 0)} ${circ}`}
                    transform={`rotate(-90 ${RING_C} ${RING_C})`}
                    strokeOpacity={ring.frac === 0 ? 0 : 1}
                    className="transition-[stroke-dasharray] duration-1000 ease-out motion-reduce:transition-none"
                  />
                </g>
              );
            })}
          </svg>
        </span>
      </div>
    </div>
  );
}

const HERO_TILES = [
  {
    key: "log",
    title: "Log Your Day",
    subtitle: "Eat, Drink, Move",
    icon: "/img/home/hero/run.png",
    from: "#BBDCF7",
    to: "#5B93D3",
    ink: "#1C3A5E",
  },
  {
    key: "hacks",
    title: "Fast Food Hacks",
    subtitle: "Quick Picks Nearby",
    icon: "/img/home/hero/burger.png",
    from: "#F8DE9B",
    to: "#E8A23C",
    ink: "#6B4710",
  },
  {
    key: "cook",
    title: "Cook At Home",
    subtitle: "Healthy Recipes",
    icon: "/img/home/hero/pot.png",
    from: "#F3BE9A",
    to: "#DD7A42",
    ink: "#6B3414",
  },
];

/** "What do you need right now?" hero: three big gradient action tiles. */
function HeroTiles({ onLog }: { onLog: () => void }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {HERO_TILES.map((t) => {
        const content = (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- small static design asset, not responsive content */}
            <img
              aria-hidden
              src={t.icon}
              alt=""
              className="pointer-events-none absolute right-5 top-5 size-24 object-contain opacity-80"
            />
            <span className="relative z-10" style={{ color: t.ink }}>
              <span className="block text-[17px] type-section-title">{t.title}</span>
              <span className="mt-0.5 block text-[13px] type-meta opacity-80">{t.subtitle}</span>
            </span>
          </>
        );
        const className =
          "tap-44 group relative flex min-h-[176px] flex-col justify-end overflow-hidden rounded-2xl p-5 text-left transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-safe:hover:-translate-y-0.5";
        const style = { backgroundImage: `linear-gradient(180deg, ${t.from}, ${t.to})` };
        if (t.key === "log") {
          return (
            <button key={t.key} type="button" onClick={onLog} className={className} style={style}>
              {content}
            </button>
          );
        }
        return (
          <Link
            key={t.key}
            to={t.key === "hacks" ? "/fast-hacks" : "/recipes"}
            className={className}
            style={style}
          >
            {content}
          </Link>
        );
      })}
    </div>
  );
}

function ProgressColumn({
  withShortcuts,
  budget,
  burned,
}: {
  withShortcuts: boolean;
  budget: Budget;
  burned: number;
}) {
  const saved = useSaved();
  const progress = <TodayProgress budget={budget} burned={burned} />;
  if (!withShortcuts) return progress;
  return (
    <div className="flex flex-col gap-3">
      {progress}
      <Link
        to="/you/saved"
        className="tap-24 tap-44 relative gap-2 self-start text-[13px] type-button-secondary text-text-secondary"
      >
        <Icon name="bookmark" size={15} color="var(--color-primary)" />
        {saved.count === 0 ? "Nothing saved yet" : `${saved.count} saved`}
      </Link>
    </div>
  );
}

export function HomeScreen() {
  useScrollToTopOnMount();
  const { profile } = useProfile();
  const logs = useLogSheet();
  const { budget } = useDayBudget();
  const { todayCalories: burned } = useActivity();
  const saved = useSaved();
  const lg = useIsLg();
  const home = useHome();
  const { coords } = useUserLocation();
  useAskForLocation();
  const place = usePlaceLabel(coords);
  const hacksRes = useFastHacks({ limit: 12, ...nearParams(coords) });
  const recipesRes = useRecipes({ limit: 12 });
  const [params, setParams] = useSearchParams();
  const [eatChips, setEatChips] = useState<string[]>([]);
  const [cookChips, setCookChips] = useState<string[]>([]);
  const guidanceTour = home.signedIn.data?.guidance?.showQuickTour ?? false;
  const [dismissed, setDismissed] = useState(false);
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const showTour =
    mounted && !dismissed && !tourDone() && (params.get("tour") === "1" || guidanceTour);

  const hacks = useMemo(
    () => (hacksRes.data?.items ?? []).map((h) => toHackVM(h)),
    [hacksRes.data],
  );
  const recipes = useMemo(() => {
    const fromHome =
      home.signedIn.data?.recommendations.recipes ?? home.guest.data?.featuredRecipes;
    const src = fromHome && fromHome.length > 0 ? fromHome : (recipesRes.data?.items ?? []);
    return src.map(toRecipeVM);
  }, [home.signedIn.data, home.guest.data, recipesRes.data]);

  const closeTour = () => {
    try {
      window.localStorage.setItem(TOUR_KEY, "1");
    } catch {
      // ignore
    }
    // Remember it on the account too, so the tour doesn't come back on another device.
    if (home.signedIn.data) {
      void profileApi
        .updateExperienceState({ quickTourCompleted: true })
        .then(() => invalidate("home"))
        .catch(() => undefined);
    }
    setDismissed(true);
    if (params.has("tour")) {
      const next = new URLSearchParams(params);
      next.delete("tour");
      setParams(next, { replace: true });
    }
  };

  const name = firstNameOf(profile) ?? "there";
  const eatOut = hacks.filter((h) => eatChips.every((c) => hackMatches(h, c)));
  const cook = recipes.filter((r) => cookChips.every((c) => recipeMatches(r, c)));
  const toggle = (set: typeof setEatChips) => (c: string) =>
    set((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]));
  const loadingHacks = hacksRes.isLoading && !hacksRes.data;
  const loadingRecipes =
    recipes.length === 0 &&
    (recipesRes.isLoading || home.signedIn.isLoading || home.guest.isLoading);

  return (
    <PageContainer className="max-w-7xl">
      {showTour && <FirstRunTour onClose={closeTour} />}
      <ListingHeader
        eyebrow={`HI, ${name.toUpperCase()}`}
        title="What do you need right now?"
        titleFontSize={26}
        subtitle="Food choices shaped around your goal and day."
        searchHint="Ask for a high-protein option nearby"
        searchTo="/search"
        topActionTo="/you/notifications"
        topActionIcon="bell"
        topActionLabel="Notifications"
      />
      <div className="mt-5">
        <HeroTiles onLog={() => logs.open("home")} />
      </div>
      <BentoGrid className="mt-6">
        <BentoCell className="xl:col-span-8">
          <FilterChips
            label="Filter eat-out suggestions"
            options={EAT_OUT_CHIPS}
            selected={eatChips}
            onToggle={toggle(setEatChips)}
            onClear={() => setEatChips([])}
          />
          <div className="mt-6">
            {coords && (
              <span className="flex min-h-11 max-w-full items-center gap-1 text-xs text-primary">
                <Icon name="location" size={14} />
                <span className="truncate">{place ?? UI.location.eyebrow}</span>
              </span>
            )}
            <SectionHeader
              title="Eat Out near you"
              subtitle={`Picked for your ${(profile?.goal ? GOAL_LABEL[profile.goal] : "your").toLowerCase()} goal`}
              action={{ label: "See all", to: "/fast-hacks" }}
            />
          </div>
          <div className="mt-3">
            {loadingHacks ? (
              <Skeleton className="h-56 w-full" />
            ) : eatOut.length === 0 ? (
              <EmptyState
                icon="filterSliders"
                title="Nothing fits that combination"
                body="Try dropping one of the selected filters."
                action={{ label: "Clear filters", onPress: () => setEatChips([]) }}
              />
            ) : (
              <Rail>
                {eatOut.slice(0, 6).map((h) => (
                  <FoodCard
                    key={h.id}
                    image={h.image}
                    title={h.title}
                    subtitle={h.restaurant}
                    brandName={h.restaurant}
                    leadingBadge={h.distanceMi !== null ? `${h.distanceMi} mi` : undefined}
                    badge={h.restaurant}
                    meta={`${h.calories} kcal · ${h.protein}g protein`}
                    fit={fitFor(h, budget)}
                    saved={saved.isSaved("fast_hack", h.id)}
                    onSave={() =>
                      void saved.toggle({
                        itemType: "fast_hack",
                        itemId: h.id,
                        title: h.title,
                        subtitle: h.restaurant,
                      })
                    }
                    to={`/hack/${h.id}`}
                  />
                ))}
              </Rail>
            )}
          </div>
        </BentoCell>
        <BentoCell className="xl:sticky xl:top-24 xl:col-span-4 xl:col-start-9 xl:row-span-2 xl:row-start-1 xl:self-start">
          <ProgressColumn withShortcuts={lg} budget={budget} burned={burned} />
        </BentoCell>
        <BentoCell className="xl:col-span-8">
          <SectionHeader title="Cook at home" action={{ label: "See all Cook", to: "/recipes" }} />
          <div className="mt-3.5">
            <FilterChips
              label="Filter recipes"
              options={COOK_CHIPS}
              selected={cookChips}
              onToggle={toggle(setCookChips)}
              onClear={() => setCookChips([])}
            />
          </div>
          <div className="mt-3">
            {loadingRecipes ? (
              <Skeleton className="h-56 w-full" />
            ) : cook.length === 0 ? (
              <EmptyState
                icon="filterSliders"
                title="Nothing fits that combination"
                body="Try dropping one of the selected filters."
                action={{ label: "Clear filters", onPress: () => setCookChips([]) }}
              />
            ) : (
              <Rail>
                {cook.slice(0, 6).map((r) => (
                  <FoodCard
                    key={r.id}
                    image={r.image}
                    title={r.title}
                    leadingBadge={r.time || undefined}
                    badge={r.badge || undefined}
                    meta={
                      <>
                        {r.ratingCount > 0 && (
                          <>
                            <RatingBadge average={r.averageRating} count={r.ratingCount} />
                            {" · "}
                          </>
                        )}
                        {`${r.calories} kcal · ${r.protein}g protein`}
                      </>
                    }
                    fit={fitFor(r, budget)}
                    saved={saved.isSaved("recipe", r.id)}
                    onSave={() =>
                      void saved.toggle({
                        itemType: "recipe",
                        itemId: r.id,
                        title: r.title,
                        subtitle: r.time,
                      })
                    }
                    to={`/recipes/${r.id}`}
                  />
                ))}
              </Rail>
            )}
          </div>
        </BentoCell>
      </BentoGrid>
    </PageContainer>
  );
}

/** `/guest`: Home behind the "needs an account" sheet. */
export function GuestScreen() {
  const session = useAppSession();
  const [params] = useSearchParams();
  useEffect(() => {
    if (session.ready && !session.isSignedIn && !session.isGuest) void startGuestSession();
  }, [session.ready, session.isSignedIn, session.isGuest]);
  return (
    <>
      <HomeScreen />
      <GuestFeatureGate feature={params.get("feature") ?? undefined} />
    </>
  );
}
