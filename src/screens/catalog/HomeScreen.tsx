"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  BentoCell,
  BentoGrid,
  DishCard,
  EmptyState,
  FilterChips,
  GuestFeatureGate,
  Icon,
  ListingHeader,
  PageContainer,
  Rail,
  SectionHeader,
  Skeleton,
  cardColumnCount,
} from "@/components";
import { PAGE_TITLE } from "@/components/styles";
import { MemberAvatar } from "@/components/Avatar/MemberAvatar";
import { HomeTour } from "@/components/Home/HomeTour";
import { WelcomeBack } from "@/components/Home/WelcomeBack";
import {
  CookSheet,
  HomeBoxes,
  HomeMetricRail,
  PhoneCookChips,
  QuickMealSheet,
  TodayProgressCard,
  type HomeBox,
  type HomeMetric,
} from "@/components/Home/HomeWidgets";
import { profileApi } from "@/lib/api";
import { useIsDesktop, useScrollToTopOnMount } from "@/lib/hooks";
import { Link, useSearchParams } from "@/lib/nav";
import { fitFor, GOAL_PHRASE, type Budget } from "@/lib/nutrition";
import {
  ACTIVE_MINUTES_GOAL,
  firstNameOf,
  invalidate,
  startGuestSession,
  useActivity,
  useAppSession,
  useDayBudget,
  useFastHacks,
  useHome,
  useMedications,
  useProfile,
  useRecipes,
  useSaved,
  useWeight,
} from "@/lib/store";
import { useTrackDays } from "@/lib/track";
import { useBodyLog } from "@/components/Track/bodyLog";
import { UI } from "@/content";
import { nearParams, useAskForLocation, usePlaceLabel, useUserLocation } from "@/lib/location";
import { cn } from "@/lib/utils";
import { useLogSheet } from "@/components/Track/LogSheet";
import { toHackVM, toRecipeVM, type HackVM, type RecipeVM } from "./adapt";

const EAT_OUT_CHIPS = [
  "All",
  "Under 500 calories",
  "High protein",
  "Nearby",
  "Ready in 15min",
  "Lower carb",
  "Budget friendly",
];
const COOK_CHIPS = [
  "All",
  "High protein",
  "Lower calorie",
  "Quick meals",
  "Easy prep",
  "Meal prep",
  "Lower carb",
];

const hackMatches = (h: HackVM, chip: string) => {
  switch (chip) {
    case "High protein":
      return h.protein >= 30;
    case "Under 500 calories":
      return h.calories < 500;
    case "Lower carb":
      return h.carbs <= 35;
    case "Nearby":
      return h.distanceMi != null && h.distanceMi <= 1.5;
    case "Ready in 15min":
      return h.tags.includes("Quick") || h.tags.includes("Quick & Easy");
    case "Budget friendly":
      return h.tags.some((t) => /deal|budget|value/i.test(t));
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
      return r.badge === "Easy";
    case "Meal prep":
      return r.tags.includes("Meal Prep");
    case "Lower carb":
      return r.carbs <= 30;
    default:
      return true;
  }
};

// v2: the earlier four-step tour used "forkthis.homeTourDone"; closing it must not hide this one.
const TOUR_KEY = "forkthis.homeTourDone.v2";
const tourDone = () => {
  try {
    return window.localStorage.getItem(TOUR_KEY) === "1";
  } catch {
    return false;
  }
};

/** A Home rail cell: fixed width in the phone rail, the grid's cell from md. */
const HOME_CARD = "w-[clamp(120px,calc((100vw-44px)/2.35),180px)] shrink-0 md:w-auto";

/** Measure a shelf rather than guess from the viewport, so two full rows always show. */
function useCardColumns(max: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(3);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const width = el.getBoundingClientRect().width;
      if (width > 0) {
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
        setColumns(cardColumnCount(width, rem, max));
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [max]);
  return { ref, columns };
}

/** Home's header line on a phone: a pin and the area name. */
function PlaceLine({ place }: { place: string | null }) {
  return (
    <span className="flex h-[18px] max-w-full items-center gap-1 text-[0.6875rem] leading-[14px] tracking-[-0.15px] text-brand-navy">
      <Icon name="location" size={12} />
      <span className="truncate">{place ?? UI.location.eyebrow}</span>
    </span>
  );
}

function PhoneHomeHeader({
  firstName,
  guest,
  place,
  openShortcut,
}: {
  firstName: string;
  guest: boolean;
  place: string | null;
  openShortcut: (id: HomeBox) => void;
}) {
  const round =
    "flex size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-focus";
  return (
    <header className="md:hidden">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <PlaceLine place={place} />
          <p className="mt-0.5 truncate text-[0.875rem] type-item-title leading-[18px] tracking-[-0.2px] text-text-secondary">
            Hey {firstName},
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Link to="/you/notifications" aria-label="Notifications center" className={round}>
            <span
              aria-hidden
              className="flex size-8 items-center justify-center rounded-full border border-border-default bg-white text-brand-navy"
            >
              <Icon name="bell" size={16} />
            </span>
          </Link>
          <Link to="/you" aria-label="My profile" data-tour="profile" className={round}>
            <MemberAvatar seed={guest ? "" : firstName} sizeClass="size-8" />
          </Link>
        </div>
      </div>
      <h1 className={cn(PAGE_TITLE, "mt-3 break-words")}>What Do You Need Right Now?</h1>
      <HomeBoxes className="mt-3.5" onPress={openShortcut} />
    </header>
  );
}

/** Home's one progress section: the recorded totals, then a tile per reading. */
function TodayPanel({
  desktop,
  budget,
  guest,
}: {
  desktop: boolean;
  budget: Budget;
  guest: boolean;
}) {
  const saved = useSaved();
  const { metrics, mealCount } = useHomeMetrics();
  const hasTotals = mealCount > 0 || budget.water.consumed > 0;
  if (guest || (!hasTotals && metrics.length === 0)) return null;
  return (
    <BentoCell>
      <div id="home-today" className="scroll-mt-24">
        <HomeMetricRail
          desktop={desktop}
          metrics={metrics}
          progress={
            hasTotals ? (
              <TodayProgressCard
                desktop={desktop}
                budget={budget}
                mealCount={mealCount}
                savedCount={desktop ? saved.count : undefined}
              />
            ) : null
          }
        />
      </div>
    </BentoCell>
  );
}

const thousands = (n: number) => Math.round(n).toLocaleString("en-US");
const RATING = {
  mood: ["Rough", "Low", "Okay", "Good", "Great"],
  energy: ["Drained", "Low", "Okay", "Good", "Great"],
};
const STEPS_GOAL = 8000;
const clock = (value: string) => {
  const [h, m] = value.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};

/** The metric tiles, from what the account records today. Nothing recorded, no tile. */
function useHomeMetrics(): { metrics: HomeMetric[]; mealCount: number } {
  const { days } = useTrackDays(1);
  const { profile } = useProfile();
  const activity = useActivity();
  const { meds } = useMedications();
  const { todayReading, previous } = useWeight();
  const { today: body } = useBodyLog();
  const meals = days[days.length - 1]?.meals ?? [];
  const metrics: HomeMetric[] = [];
  const add = (
    id: string,
    icon: HomeMetric["icon"],
    label: string,
    value: string,
    unit: string,
    sub: string,
    color = "var(--color-brand-navy)",
  ) => metrics.push({ id, icon, label, value, unit, sub, color });

  if (body.steps) add("steps", "runner", "Steps", thousands(body.steps), "", `of ${thousands(STEPS_GOAL)} goal`);
  if (meals.length > 0) {
    for (const [key, label] of [["carbs", "Carbs"], ["fat", "Fat"]] as const) {
      const goal = profile?.targets?.[key];
      add(
        key,
        "forkSpoon",
        label,
        thousands(meals.reduce((sum, m) => sum + m[key], 0)),
        "g",
        goal ? `of ${Math.round(goal)}g goal` : "No goal set",
        "var(--color-graphic)",
      );
    }
  }
  if (activity.todayEntries.length > 0)
    add("active", "fire", "Active", String(activity.todayMinutes), "min", `of ${ACTIVE_MINUTES_GOAL} min goal`, "var(--color-accent)");
  const taken = meds.filter((m) => m.taken).length;
  if (taken > 0)
    add("meds", "medication", "Medication", `${taken}/${meds.length}`, "", taken === meds.length ? "All taken today" : "Doses today", "var(--color-accent)");
  if (body.sleepHours) add("sleep", "moon", "Sleep", body.sleepHours.toFixed(1), "hr", "Last night", "var(--color-navy-400)");
  else {
    if (body.bedtime) add("bedtime", "moon", "Bedtime", clock(body.bedtime), "", "Recorded");
    if (body.wakeTime) add("wake-time", "clock", "Wake time", clock(body.wakeTime), "", "Recorded");
  }
  const weight = todayReading ?? previous;
  if (weight) {
    const imperial = profile?.isImperial ?? true;
    add(
      "weight",
      "weightScale",
      "Weight",
      (weight.pounds * (imperial ? 1 : 0.453592)).toFixed(1),
      imperial ? "lb" : "kg",
      "Latest check-in",
      "var(--color-text-secondary)",
    );
  }
  if (body.bodyFat) add("body-fat", "ruler", "Body fat", String(body.bodyFat), "%", "Measured today", "var(--color-text-secondary)");
  const mood = RATING.mood.findIndex((w) => w.toLowerCase() === body.feeling) + 1;
  if (mood > 0) add("mood", "faceSmile", "Mood", `${mood}/5`, "", RATING.mood[mood - 1]);
  if (body.energy) add("energy", "bolt", "Energy", `${body.energy}/5`, "", RATING.energy[body.energy - 1] ?? "Recorded");
  return { metrics, mealCount: meals.length };
}

export function HomeScreen() {
  useScrollToTopOnMount();
  const { profile } = useProfile();
  const session = useAppSession();
  const guest = !session.isSignedIn;
  const logs = useLogSheet();
  const { budget } = useDayBudget();
  const desktop = useIsDesktop();
  const home = useHome();
  const { coords } = useUserLocation();
  useAskForLocation();
  const place = usePlaceLabel(coords);
  const hacksRes = useFastHacks({ limit: 12, ...nearParams(coords) });
  const recipesRes = useRecipes({ limit: 12 });
  const [params, setParams] = useSearchParams();
  const [eatChips, setEatChips] = useState<string[]>([]);
  const [cookChips, setCookChips] = useState<string[]>([]);
  const [homePicker, setHomePicker] = useState<"eat" | "cook" | null>(null);
  const { ref: eatShelfRef, columns: eatColumns } = useCardColumns(4);
  const { ref: cookShelfRef, columns: cookColumns } = useCardColumns(4);
  const [dismissed, setDismissed] = useState(false);
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  // The tour starts by itself on a first visit: for a guest, or for an account that has not
  // finished it (the backend's guidance flag). `?tour=1` (after the quiz or sign-in) replays it.
  const guidanceTour = home.signedIn.data?.guidance?.showQuickTour ?? false;
  const firstVisit = session.ready && (session.isSignedIn ? guidanceTour : true);
  const showTour =
    mounted &&
    !dismissed &&
    (params.get("tour") === "1" || (firstVisit && !tourDone() && !params.has("log")));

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

  const openShortcut = (id: HomeBox) => {
    if (id === "today") logs.open("home");
    else setHomePicker(id);
  };

  const firstName = guest ? "there" : (firstNameOf(profile) ?? "there");
  const goalKey = profile?.goal ?? null;
  const goalPhrase = GOAL_PHRASE[goalKey ?? "maintain"];
  const eatOut = hacks.filter((h) => eatChips.every((c) => hackMatches(h, c)));
  const cook = recipes.filter((r) => cookChips.every((c) => recipeMatches(r, c)));
  const toggle = (set: typeof setEatChips) => (c: string) =>
    set((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]));
  const loadingHacks = hacksRes.isLoading && !hacksRes.data;
  const loadingRecipes =
    recipes.length === 0 &&
    (recipesRes.isLoading || home.signedIn.isLoading || home.guest.isLoading);
  const personalised = budget.personalised;

  return (
    <PageContainer className="max-w-[1728px] max-md:pt-2">
      {showTour && <HomeTour onClose={closeTour} onTry={() => logs.open("home")} />}
      {!desktop ? (
        <PhoneHomeHeader
          firstName={firstName}
          guest={guest}
          place={coords ? place : null}
          openShortcut={openShortcut}
        />
      ) : (
        <>
          <ListingHeader
            eyebrow={`Hi ${firstName},`}
            title="What Do You Need Right Now?"
            titleFontSize={26}
            subtitle="Food choices shaped around your goal and day."
            searchHint="Ask for a high-protein option nearby"
            searchTo="/search"
            topActionTo="/you/notifications"
            topActionIcon="bell"
            topActionLabel="Notifications"
          />
          <HomeBoxes className="mt-6" onPress={openShortcut} />
        </>
      )}

      <WelcomeBack className="max-md:mb-6 md:mt-6" />
      <div>
        <BentoGrid className="mt-7 md:mt-6">
          <BentoCell>
            <div id="home-eat" className="scroll-mt-24">
              <SectionHeader
                title="Eat out"
                subtitle="Restaurant orders and fast-food hacks."
                action={{ label: "See all", to: "/fast-hacks" }}
              />
            </div>
            <div className="mt-3.5 hidden md:block">
              <FilterChips
                label="Filter eat-out suggestions"
                options={EAT_OUT_CHIPS}
                selected={eatChips}
                onToggle={toggle(setEatChips)}
                onClear={() => setEatChips([])}
              />
            </div>
            <div ref={eatShelfRef} className="mt-3">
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
                <Rail home>
                  {eatOut.slice(0, desktop ? eatColumns * 2 : undefined).map((h) => (
                    <div key={h.id} className={HOME_CARD}>
                      <DishCard
                        layout={desktop ? "stack" : "compact"}
                        personalised={personalised}
                        item={{
                          id: h.id,
                          image: h.image,
                          title: h.title,
                          brandName: h.restaurant,
                          leadingBadge: h.distanceMi !== null ? `${h.distanceMi} mi` : undefined,
                          description: h.description || h.orderScript.join(" · ") || undefined,
                          calories: h.calories,
                          protein: h.protein,
                          fit: fitFor(h, budget),
                          to: `/hack/${h.id}`,
                        }}
                      />
                    </div>
                  ))}
                </Rail>
              )}
            </div>
          </BentoCell>

          <TodayPanel desktop={desktop} budget={budget} guest={guest} />

          <BentoCell>
            <div id="home-cook" className="scroll-mt-24">
              <SectionHeader title="Cook at Home" action={{ label: "See all", to: "/recipes" }} />
            </div>
            <div className="mt-3.5 max-md:mt-2.5">
              {desktop ? (
                <FilterChips
                  label="Filter recipes"
                  options={COOK_CHIPS}
                  selected={cookChips}
                  onToggle={toggle(setCookChips)}
                  onClear={() => setCookChips([])}
                />
              ) : (
                <PhoneCookChips
                  options={COOK_CHIPS}
                  selected={cookChips[0] ?? null}
                  onSelect={(tag) => setCookChips(tag ? [tag] : [])}
                />
              )}
            </div>
            <div ref={cookShelfRef} className="mt-3">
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
                <Rail home>
                  {cook.slice(0, desktop ? cookColumns * 2 : undefined).map((r) => (
                    <div key={r.id} className={HOME_CARD}>
                      <DishCard
                        layout={desktop ? "stack" : "compact"}
                        personalised={personalised}
                        item={{
                          id: r.id,
                          image: r.image,
                          title: r.title,
                          description: r.description || undefined,
                          calories: r.calories,
                          protein: r.protein,
                          fit: fitFor(r, budget),
                          to: `/recipes/${r.id}`,
                        }}
                      />
                    </div>
                  ))}
                </Rail>
              )}
            </div>
          </BentoCell>
        </BentoGrid>
      </div>
      {homePicker === "eat" && (
        <QuickMealSheet
          hacks={hacks}
          budget={budget}
          goal={goalKey}
          onClose={() => setHomePicker(null)}
        />
      )}
      {homePicker === "cook" && (
        <CookSheet
          recipes={recipes}
          budget={budget}
          goal={goalKey}
          goalPhrase={goalPhrase}
          onClose={() => setHomePicker(null)}
        />
      )}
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
