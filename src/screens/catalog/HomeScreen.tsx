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
  "Ready in 15 min",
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
    case "Ready in 15 min":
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

/** Home's progress block. The saved count under it appears from lg. */
function TodayPanel({
  withShortcuts,
  budget,
  guest,
  metrics,
}: {
  withShortcuts: boolean;
  budget: Budget;
  guest: boolean;
  metrics: HomeMetric[];
}) {
  const saved = useSaved();
  if (!withShortcuts) {
    return (
      <HomeMetricRail
        progress={<TodayProgressCard phone guest={guest} budget={budget} />}
        metrics={metrics}
        locked={guest}
      />
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <TodayProgressCard budget={budget} />
      <Link
        to="/you/saved"
        className="tap-24 tap-44 relative gap-2 self-start text-[0.8125rem] type-button-secondary text-text-secondary"
      >
        <Icon name="bookmark" size={15} color="var(--color-primary)" />
        {saved.count === 0 ? "Nothing saved yet" : `${saved.count} saved`}
      </Link>
    </div>
  );
}

/** The phone rail's metric cards, from what the account records today. */
function useHomeMetrics(): HomeMetric[] {
  const { days } = useTrackDays(1);
  const activity = useActivity();
  const { meds } = useMedications();
  const { todayReading, previous } = useWeight();
  const day = days[days.length - 1];
  const carbs = day ? Math.round(day.meals.reduce((s, m) => s + m.carbs, 0)) : 0;
  const taken = meds.filter((m) => m.taken).length;
  const weight = todayReading?.pounds ?? previous?.pounds ?? 0;
  const metrics: HomeMetric[] = [
    {
      id: "carbs",
      icon: "forkSpoon",
      label: "Carbs",
      value: String(carbs),
      unit: "g",
      sub: "eaten today",
      fraction: null,
      color: "var(--color-graphic)",
    },
    {
      id: "active",
      icon: "fire",
      label: "Active",
      value: String(activity.todayMinutes),
      unit: "min",
      sub: `of ${ACTIVE_MINUTES_GOAL} min goal`,
      fraction: activity.todayMinutes / ACTIVE_MINUTES_GOAL,
      color: "var(--color-accent-graphic)",
    },
  ];
  if (meds.length > 0) {
    metrics.push({
      id: "meds",
      icon: "medication",
      label: "Medication",
      value: `${taken}/${meds.length}`,
      unit: "",
      sub: taken === meds.length ? "all taken today" : "doses today",
      fraction: taken / meds.length,
      color: "var(--color-accent-graphic)",
    });
  }
  metrics.push({
    id: "weight",
    icon: "weightScale",
    label: "Weight",
    value: weight > 0 ? weight.toFixed(1) : "–",
    unit: weight > 0 ? "lb" : "",
    sub: "latest check-in",
    fraction: null,
    color: "var(--color-text-secondary)",
  });
  return metrics;
}

export function HomeScreen() {
  useScrollToTopOnMount();
  const { profile } = useProfile();
  const session = useAppSession();
  const guest = !session.isSignedIn;
  const logs = useLogSheet();
  const { budget } = useDayBudget();
  const desktop = useIsDesktop();
  // The Today panel takes the right column only when the content (not the viewport) has room for
  // four full-size cards beside it.
  const [roomy, setRoomy] = useState(false);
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
  const metrics = useHomeMetrics();
  const { ref: eatShelfRef, columns: eatColumns } = useCardColumns(4);
  const { ref: cookShelfRef, columns: cookColumns } = useCardColumns(4);
  const gridRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setRoomy(entry.contentRect.width >= 1380));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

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
      <div ref={gridRef}>
        <BentoGrid className="mt-7 md:mt-6">
          <BentoCell className={cn(roomy && "lg:col-span-9")}>
            <div className="hidden md:block">
              <FilterChips
                label="Filter eat-out suggestions"
                options={EAT_OUT_CHIPS}
                selected={eatChips}
                onToggle={toggle(setEatChips)}
                onClear={() => setEatChips([])}
              />
            </div>
            <div id="home-eat" className="scroll-mt-24 md:mt-6">
              {coords && (
                <span className="mt-[3px] hidden min-h-11 max-w-full items-center gap-2 text-xs type-meta text-text-secondary md:flex">
                  <Icon name="location" size={14} />
                  <span className="truncate">{place ?? UI.location.eyebrow}</span>
                </span>
              )}
              <SectionHeader
                title="Eat Out Near You"
                subtitle={`Picked for your ${goalPhrase} goal`}
                action={{ label: "See all", to: "/fast-hacks" }}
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

          <BentoCell
            className={cn(
              roomy &&
                "lg:sticky lg:top-24 lg:col-span-3 lg:col-start-10 lg:row-span-2 lg:row-start-1 lg:self-start",
            )}
          >
            <div id="home-today" className="scroll-mt-24">
              <TodayPanel
                withShortcuts={desktop}
                budget={budget}
                guest={guest}
                metrics={metrics}
              />
            </div>
          </BentoCell>

          <BentoCell className={cn(roomy && "lg:col-span-9")}>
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
