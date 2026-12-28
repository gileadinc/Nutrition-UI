"use client";

import { createPortal } from "react-dom";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Icon, type IconName } from "@/components/Icon";
import { AppImage } from "@/components/AppImage";
import { PrimaryButton } from "@/components/Button";
import { AppTextField } from "@/components/TextField";
import { useSearchParams } from "@/lib/nav";
import {
  toast,
  useActivity,
  useRequireAccount,
  useTrackingActions,
  useWeight,
} from "@/lib/store";
import { dayCalories, dayWaterOz, useTrackDays } from "@/lib/track";
import { cn } from "@/lib/utils";
import { useBodyLog } from "./bodyLog";
import { DirectMacros, ManualFood } from "./MacroEntry";
import { MealPanel } from "./MealPanel";
import { MedicationPanel } from "./MedicationPanel";
import { ActivityPanel, Footer, WaterPanel, WeightPanel, type Result } from "./LogPanels";
export { WaterBottle } from "./LogPanels";

/* --------------------------------------------------------------- routing */

export type LogTab =
  | "meal"
  | "macros"
  | "water"
  | "activity"
  | "steps"
  | "weight"
  | "body"
  | "sleep"
  | "feelings"
  | "medication";

const TABS: LogTab[] = [
  "meal",
  "macros",
  "water",
  "activity",
  "steps",
  "weight",
  "body",
  "sleep",
  "feelings",
  "medication",
];
const PARAM = "log";

const asTab = (v: string | null): LogTab | "home" | null =>
  v === "home" ? "home" : v && (TABS as string[]).includes(v) ? (v as LogTab) : null;

/** Open / switch / close the log sheet through the `?log=` query param (works over any page). */
export function useLogSheet() {
  const [params, setParams] = useSearchParams();
  const tab = asTab(params.get(PARAM));
  const set = useCallback(
    (next: string | null) => {
      const p = new URLSearchParams(params);
      if (next) p.set(PARAM, next);
      else {
        p.delete(PARAM);
        p.delete("logMeal");
        p.delete("portion");
      }
      setParams(p, { replace: true });
    },
    [params, setParams],
  );
  return {
    tab,
    open: (t: LogTab | "home") => set(t),
    switchTo: (t: LogTab | "home") => set(t),
    close: () => set(null),
  };
}

/* ------------------------------------------------------------- flow data */

interface Flow {
  key: LogTab;
  label: string;
  group: string;
  icon: IconName;
}

const FLOWS: Flow[] = [
  { key: "meal", label: "Meal", group: "Food", icon: "forkSpoon" },
  { key: "macros", label: "Macros", group: "Food", icon: "chartBar" },
  { key: "water", label: "Water", group: "Food", icon: "droplet" },
  { key: "activity", label: "Activity", group: "Move", icon: "walking" },
  { key: "steps", label: "Steps", group: "Move", icon: "runningShoes" },
  { key: "weight", label: "Weight", group: "Body", icon: "weightScale" },
  { key: "body", label: "Measurements", group: "Body", icon: "ruler" },
  { key: "sleep", label: "Sleep", group: "Sleep & feelings", icon: "moon" },
  { key: "feelings", label: "How you feel", group: "Sleep & feelings", icon: "faceSmile" },
  { key: "medication", label: "Medication", group: "Medication", icon: "medication" },
];

const OZ_ML = 29.5735;
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

/* ------------------------------------------------------------------ shell */

export function SheetFrame({
  labelledBy,
  onClose,
  className,
  fullScreen = false,
  children,
}: {
  labelledBy: string;
  onClose: () => void;
  className?: string;
  /** A page of its own at every width, instead of a sheet or a centred dialog. */
  fullScreen?: boolean;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  useEffect(() => {
    if (!mounted) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    panel.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey, true);
    };
  }, [onClose, mounted]);
  if (!mounted) return null;
  return createPortal(
    <div
      className={cn(
        "fixed inset-0 z-50 flex items-end justify-center",
        !fullScreen && "md:items-center md:p-8",
      )}
    >
      <button
        type="button"
        aria-label="Close log"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 size-full cursor-default bg-black/50 motion-safe:animate-[fade-in_200ms_ease-out]"
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        data-testid="log-sheet"
        className={cn(
          fullScreen
            ? "relative z-10 flex h-dvh w-full flex-col bg-brand-cream focus:outline-none"
            : "drawer-panel relative z-10 max-h-[92dvh] w-full overflow-y-auto rounded-t-[28px] bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] focus:outline-none md:max-w-md md:rounded-[24px] md:border md:border-border-default md:px-7 md:pb-7",
          className,
        )}
      >
        {!fullScreen && (
          <span
            aria-hidden
            className="mx-auto mt-3 block h-1 w-9 rounded-full bg-border-default md:hidden"
          />
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}

const CIRCLE_BTN =
  "flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-warm-gray transition-colors hover:bg-primary-soft";

/** Mounted once in the app shell: shows the sheet whenever `?log=` is set. */
export function LogSheetHost() {
  const { tab, switchTo, close } = useLogSheet();
  const [params] = useSearchParams();
  if (!tab) return null;
  return (
    <LogSheet tab={tab} initialMeal={params.get("logMeal")} switchTo={switchTo} onClose={close} />
  );
}

const AGAIN: Partial<Record<LogTab, string>> = {
  meal: "Log another meal",
  activity: "Log another activity",
  weight: "Log another weigh-in",
  body: "Log more measurements",
  sleep: "Log sleep again",
  feelings: "Check in again",
  steps: "Update steps",
  medication: "Back to today’s doses",
};

function LogSheet({
  tab,
  initialMeal,
  switchTo,
  onClose,
}: {
  tab: LogTab | "home";
  initialMeal: string | null;
  switchTo: (t: LogTab | "home") => void;
  onClose: () => void;
}) {
  const id = useId();
  const [result, setResult] = useState<Result | null>(null);
  const [round, setRound] = useState(0);
  const [byHand, setByHand] = useState(tab === "macros");
  const flow = tab === "macros" ? "meal" : tab;
  const meta =
    flow === "home" ? null : FLOWS.find((f) => f.key === (tab === "macros" ? "meal" : tab));


  const goHome = () => {
    setResult(null);
    setByHand(false);
    switchTo("home");
  };
  const fromMeal = byHand && flow === "meal" && tab !== "macros";
  const back = () => (fromMeal ? setByHand(false) : goHome());
  const title =
    flow === "home"
      ? "What Are You Logging?"
      : byHand
        ? tab === "macros"
          ? "Macros"
          : "Enter by Hand"
        : (meta?.label ?? "");

  return (
    <SheetFrame labelledBy={id} onClose={onClose} className={
        flow === "meal" ? "md:max-w-[820px]" : flow === "home" ? "md:max-w-3xl" : "md:max-w-2xl"
      }>
      <header className="flex items-center gap-2 pt-3 md:pt-7">
        {flow !== "home" && (
          <button
            type="button"
            onClick={back}
            aria-label={fromMeal ? "Back to search meals" : "Back to all logs"}
            className={CIRCLE_BTN}
          >
            <Icon name="arrowBack" size={18} color="var(--color-text-primary)" />
          </button>
        )}
        <div className="min-w-0 flex-1">
          {flow !== "home" && meta?.group !== title && (
            <p className="text-[12px] type-meta text-text-secondary">{meta?.group}</p>
          )}
          <h2
            id={id}
            className="truncate text-xl type-section-title leading-6 tracking-[-0.9px] text-brand-navy"
          >
            {title}
          </h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className={CIRCLE_BTN}>
          <Icon name="close" size={16} color="var(--color-text-primary)" />
        </button>
      </header>
      <div role="region" aria-label={title} className="mt-5 overflow-x-clip">
        {flow === "home" ? (
          <HomePanel onPick={(t) => switchTo(t)} />
        ) : result ? (
          <ResultCard
            icon={meta?.icon ?? "tick"}
            category={flow === "meal" ? "Meal" : (meta?.label ?? "")}
            result={{
              ...result,
              undo: result.undo
                ? () => {
                    result.undo?.();
                    setResult(null);
                    setRound((n) => n + 1);
                  }
                : undefined,
            }}
            againLabel={AGAIN[flow] ?? "Log another"}
            onAgain={() => {
              setResult(null);
              setRound((n) => n + 1);
            }}
            onDone={onClose}
          />
        ) : (
          <div key={`${tab}-${byHand}-${round}`}>
            {flow === "meal" && !byHand && (
              <MealPanel
                initialMeal={initialMeal}
                report={setResult}
              />
            )}
            {flow === "meal" && byHand && (
              (tab === "macros" ? (
              <DirectMacros initialMeal={initialMeal} report={setResult} />
            ) : (
              <ManualFood initialMeal={initialMeal} report={setResult} />
            ))
            )}
            {flow === "water" && <WaterPanel />}
            {flow === "activity" && <ActivityPanel report={setResult} />}
            {flow === "weight" && <WeightPanel report={setResult} />}
            {flow === "medication" && <MedicationPanel onClose={onClose} report={setResult} />}
            {(flow === "steps" || flow === "sleep" || flow === "feelings" || flow === "body") && (
              <BodyPanel kind={flow} report={setResult} />
            )}
          </div>
        )}
      </div>
    </SheetFrame>
  );
}

/* ------------------------------------------------------------------- home */

function useStatus() {
  const { days } = useTrackDays(1);
  const day = days[days.length - 1];
  const activity = useActivity();
  const weight = useWeight();
  const body = useBodyLog();
  const water = day ? dayWaterOz(day) : 0;
  const waterGoal = day?.waterGoalOz ?? 64;
  const eaten = day ? dayCalories(day) : 0;
  const meals = day?.meals.length ?? 0;
  const line: Record<string, { line: string }> = {
    meal: { line: meals === 0 ? "Nothing yet" : `${meals} logged · ${fmt(eaten)} kcal` },
    water: { line: water === 0 ? "Nothing yet" : `${fmt(water)} of ${fmt(waterGoal)} oz` },
    activity: {
      line: activity.todayMinutes === 0 ? "Nothing yet" : `${activity.todayMinutes} min today`,
    },
    steps: { line: body.today.steps ? `${fmt(body.today.steps)} steps` : "Not logged" },
    weight: { line: weight.todayReading ? "Weighed today" : "Not weighed" },
    body: { line: body.today.measurements ? "Measured today" : "Optional" },
    sleep: { line: body.today.sleepHours ? `${body.today.sleepHours} h` : "Not logged" },
    feelings: { line: body.today.feeling ? "Checked in" : "Not checked in" },
    medication: { line: "Open schedule" },
  };
  return line;
}

/** The launcher's three picture tiles, in the design's order. */
const MAIN_TILES: { key: LogTab; title: string; art: string; tone: string }[] = [
  { key: "meal", title: "Food", art: "/brand/log-modal-food.svg", tone: "bg-[#FFF0E3]" },
  { key: "water", title: "Water", art: "/brand/log-modal-water.svg", tone: "bg-[#E7F4FF]" },
  { key: "activity", title: "Activity", art: "/brand/log-modal-activity.svg", tone: "bg-[#E3F6F1]" },
];
const MORE_TILES: LogTab[] = [
  "macros",
  "steps",
  "weight",
  "body",
  "sleep",
  "feelings",
  "medication",
];
/** Status lines that only say nothing is there yet; a tile leaves them out. */
const EMPTY_LINES = [
  "Nothing yet",
  "Not logged",
  "Not weighed",
  "Optional",
  "Not checked in",
  "Open schedule",
];
const MORE_TILE =
  "flex min-h-16 w-full min-w-0 items-center gap-2 rounded-2xl border border-border-divider bg-white px-3 py-3 text-left text-brand-navy transition-colors hover:bg-brand-warm-gray focus-visible:outline-2 focus-visible:outline-focus";

function QuickAmounts({
  label,
  unit,
  amounts,
  color,
  onAdd,
}: {
  label: string;
  unit: string;
  amounts: number[];
  color: string;
  onAdd: (amount: number) => void;
}) {
  return (
    <div>
      <p className="mb-1 px-3 text-sm type-button text-brand-navy">{label}</p>
      <div role="group" aria-label={`Quick add ${label.toLowerCase()}`} className="grid grid-cols-3 gap-1.5 px-2.5 pb-2.5">
        {amounts.map((amount) => (
          <button
            key={amount}
            type="button"
            onClick={() => onAdd(amount)}
            aria-label={`Add ${amount} ${unit}`}
            style={{ backgroundColor: `color-mix(in srgb, ${color} 7%, white)`, color }}
            className="flex h-11 flex-col items-center justify-center rounded-[10px] py-1 leading-tight transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-focus"
          >
            <span className="text-[13px] type-button tabular-nums">+{amount}</span>
            <span className="text-[11px] type-meta">{unit}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function HomePanel({ onPick }: { onPick: (t: LogTab) => void }) {
  const line = useStatus();
  const requireAccount = useRequireAccount();
  const { addWater, remove } = useTrackingActions();
  const activity = useActivity();
  const subtitle = (k: LogTab) => {
    const text = line[k]?.line;
    return text && !EMPTY_LINES.includes(text) ? text : null;
  };
  const describe = (title: string, k: LogTab) => (line[k] ? `${title}. ${line[k].line}` : title);

  const quickWater = async (oz: number) => {
    if (!requireAccount("Tracking")) return;
    try {
      const entry = await addWater(Math.round(oz * OZ_ML));
      toast.success(`+${oz} oz water`, {
        action: { label: "Undo", run: () => void remove(entry.entryId) },
      });
    } catch {
      toast.error("That did not log", { body: "Nothing was added. Please try again." });
    }
  };

  const quickWalk = (minutes: number) => {
    if (!requireAccount("Tracking")) return;
    const entry = activity.add({ name: "Walking", minutes, calories: Math.round(minutes * 5.6) });
    toast.success(`${minutes} min walking`, {
      action: { label: "Undo", run: () => activity.remove(entry.id) },
    });
  };

  return (
    <div data-testid="log-bento" className="flex flex-col gap-5">
      <div className="space-y-2.5">
        <div role="group" aria-label="Main logging actions" className="grid grid-cols-3 gap-2">
          {MAIN_TILES.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => onPick(t.key)}
              aria-label={describe(t.title, t.key)}
              className={cn(
                "flex min-h-28 w-full min-w-0 flex-col items-center justify-center gap-2 rounded-2xl px-1 py-4 text-center text-brand-navy transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-focus",
                t.tone,
              )}
            >
              <AppImage src={t.art} alt="" className="size-12 shrink-0 object-contain md:size-14" />
              <span className="min-w-0 [overflow-wrap:anywhere]">
                <span className="text-base type-section-title">{t.title}</span>
                {subtitle(t.key) && (
                  <span className="mt-1 block text-xs type-meta text-text-secondary">{subtitle(t.key)}</span>
                )}
              </span>
            </button>
          ))}
        </div>
        <details className="rounded-2xl border border-border-divider bg-white">
          <summary className="cursor-pointer px-4 py-3 text-sm type-button text-brand-navy">
            Quick add amounts
          </summary>
          <QuickAmounts label="Water" unit="oz" amounts={[8, 24, 40]} color="var(--color-water)" onAdd={(oz) => void quickWater(oz)} />
          <QuickAmounts label="Walking" unit="min" amounts={[10, 20, 30]} color="var(--color-brand-navy)" onAdd={quickWalk} />
        </details>
      </div>
      <section aria-labelledby="more-log-title">
        <h3 id="more-log-title" className="mb-2 text-sm type-section-title text-brand-navy">
          More to log
        </h3>
        <div className="grid grid-cols-2 gap-2">
          {MORE_TILES.map((k) => {
            const f = FLOWS.find((x) => x.key === k)!;
            return (
              <button
                key={k}
                type="button"
                onClick={() => onPick(k)}
                aria-label={describe(f.label, k)}
                className={cn(MORE_TILE, k === "medication" && "col-span-2")}
              >
                <Icon
                  name={k === "macros" ? "pencilEdit" : f.icon}
                  size={20}
                  color={k === "medication" ? "var(--color-accent-ink)" : "var(--color-brand-navy)"}
                  className="shrink-0"
                />
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  <span className="block text-sm type-button text-text-primary">{f.label}</span>
                  {subtitle(k) && (
                    <span className="block text-xs type-meta text-text-secondary">{subtitle(k)}</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/* ---------------------------------------------------------------- results */

function ResultCard({
  icon,
  category,
  result,
  againLabel,
  onAgain,
  onDone,
}: {
  icon: IconName;
  category: string;
  result: Result;
  againLabel: string;
  onAgain: () => void;
  onDone: () => void;
}) {
  const pct = result.progress
    ? Math.min(100, Math.round((result.progress.value / Math.max(1, result.progress.goal)) * 100))
    : 0;
  return (
    <div
      className="flex flex-col items-center gap-5 pb-2 text-center"
      role="status"
      aria-live="polite"
    >
      <span className="flex size-14 items-center justify-center rounded-full bg-positive">
        <Icon name="tick" size={26} color="var(--color-positive-ink)" />
      </span>
      <div>
        <p className="text-[12px] type-meta uppercase tracking-[0.08em] text-text-secondary">
          {category} logged
        </p>
        <h3 className="mt-1 text-xl type-section-title text-brand-navy">{result.title}</h3>
      </div>
      {result.hero && (
        <p className="flex items-center justify-center gap-2 text-brand-navy">
          <Icon name={icon} size={22} color="currentColor" />
          <span className="text-[48px] leading-none type-numeral tabular-nums tracking-[-2px]">
            {result.hero.value}
          </span>
          <span className="text-[16px] text-text-secondary">{result.hero.unit}</span>
        </p>
      )}
      {result.chips && (
        <ul className="flex flex-wrap items-center justify-center gap-2">
          {result.chips.map((c) => (
            <li
              key={c}
              className="rounded-full border border-border-default px-3 py-1 text-[12px] type-meta text-text-secondary"
            >
              {c}
            </li>
          ))}
        </ul>
      )}
      {result.progress && (
        <div className="w-full max-w-xs">
          <div className="h-2 overflow-hidden rounded-full bg-navy-100">
            <div className="h-full rounded-full bg-brand-navy" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1.5 text-[12px] type-meta text-text-secondary">
            {fmt(result.progress.value)} {result.progress.label}
          </p>
        </div>
      )}
      {result.milestone && (
        <p className="rounded-full bg-positive px-3 py-1 text-[12px] type-button text-positive-ink">
          {result.milestone}
        </p>
      )}
      <div className="flex w-full flex-col gap-2.5">
        <PrimaryButton label="Done" onPress={onDone} />
        <button
          type="button"
          onClick={onAgain}
          className="tap-44 relative h-12 rounded-full border border-border-default text-[14px] type-button-secondary text-primary"
        >
          {againLabel}
        </button>
        {result.undo && (
          <button
            type="button"
            onClick={result.undo}
            className="tap-44 relative text-[13px] type-button text-primary"
          >
            Undo
          </button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ small parts */

/* ------------------------------------------------- steps, sleep & others */

const FEELINGS: { key: string; label: string; icon: IconName }[] = [
  { key: "rough", label: "Rough", icon: "faceSad" },
  { key: "low", label: "Low", icon: "faceNeutral" },
  { key: "okay", label: "Okay", icon: "faceSmile" },
  { key: "good", label: "Good", icon: "faceSmilePlus" },
  { key: "great", label: "Great", icon: "faceGrinning" },
];

function BodyPanel({
  kind,
  report,
}: {
  kind: "steps" | "sleep" | "feelings" | "body";
  report: (r: Result) => void;
}) {
  const log = useBodyLog();
  const [steps, setSteps] = useState(String(log.today.steps ?? ""));
  const [sleep, setSleep] = useState(log.today.sleepHours ?? 7.5);
  const [feel, setFeel] = useState<string | null>(log.today.feeling ?? null);
  const [m, setM] = useState({ waist: "", hips: "", chest: "" });

  if (kind === "steps") {
    const n = Number(steps);
    const ok = Number.isFinite(n) && n > 0 && n <= 100000;
    return (
      <div className="flex flex-col gap-5">
        <AppTextField
          label="Steps today"
          type="number"
          value={steps}
          onChange={setSteps}
          hint="From your phone or watch."
        />
        <Footer>
          <PrimaryButton
            label="Save steps"
            disabled={!ok}
            onPress={() => {
              const prev = log.today.steps ?? null;
              log.set({ steps: Math.round(n) });
              report({
                title: "Steps saved",
                hero: { value: fmt(n), unit: "steps" },
                undo: () => log.set({ steps: prev }),
              });
            }}
          />
        </Footer>
      </div>
    );
  }
  if (kind === "sleep") {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-center gap-6 py-2">
          <button
            type="button"
            aria-label="Half an hour less"
            onClick={() => setSleep((h) => Math.max(1, h - 0.5))}
            className="tap-44 relative flex size-12 items-center justify-center rounded-full border border-border-default text-brand-navy hover:bg-brand-warm-gray"
          >
            <Icon name="minusSign" size={18} color="currentColor" />
          </button>
          <p aria-live="polite" className="min-w-[9rem] text-center">
            <span className="text-[64px] leading-none type-numeral tabular-nums tracking-[-3px] text-brand-navy">
              {sleep}
            </span>
            <span className="ml-1.5 text-[16px] text-text-secondary">h</span>
          </p>
          <button
            type="button"
            aria-label="Half an hour more"
            onClick={() => setSleep((h) => Math.min(16, h + 0.5))}
            className="tap-44 relative flex size-12 items-center justify-center rounded-full border border-border-default text-brand-navy hover:bg-brand-warm-gray"
          >
            <Icon name="plusSign" size={18} color="currentColor" />
          </button>
        </div>
        <Footer>
          <PrimaryButton
            label={`Log ${sleep} h`}
            onPress={() => {
              const prev = log.today.sleepHours ?? null;
              log.set({ sleepHours: sleep });
              report({
                title: "Sleep saved",
                hero: { value: String(sleep), unit: "h" },
                undo: () => log.set({ sleepHours: prev }),
              });
            }}
          />
        </Footer>
      </div>
    );
  }
  if (kind === "feelings") {
    return (
      <div className="flex flex-col gap-6">
        <div role="radiogroup" aria-label="How you feel" className="grid grid-cols-5 gap-2">
          {FEELINGS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="radio"
              aria-checked={feel === f.key}
              onClick={() => setFeel(f.key)}
              className={cn(
                "tap-44 relative flex flex-col items-center gap-1.5 rounded-2xl border py-3 text-[12px]",
                feel === f.key
                  ? "border-selected bg-brand-teal-soft text-brand-navy"
                  : "border-border-default text-text-secondary",
              )}
            >
              <Icon name={f.icon} size={26} color="currentColor" />
              {f.label}
            </button>
          ))}
        </div>
        <Footer>
          <PrimaryButton
            label="Save check-in"
            disabled={!feel}
            onPress={() => {
              const prev = log.today.feeling ?? null;
              log.set({ feeling: feel });
              report({
                title: "Checked in",
                chips: [FEELINGS.find((f) => f.key === feel)?.label ?? ""],
                undo: () => log.set({ feeling: prev }),
              });
            }}
          />
        </Footer>
      </div>
    );
  }
  const any = [m.waist, m.hips, m.chest].some((v) => Number(v) > 0);
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-3">
        <AppTextField
          label="Waist (in)"
          type="number"
          value={m.waist}
          onChange={(v) => setM({ ...m, waist: v })}
        />
        <AppTextField
          label="Hips (in)"
          type="number"
          value={m.hips}
          onChange={(v) => setM({ ...m, hips: v })}
        />
        <AppTextField
          label="Chest (in)"
          type="number"
          value={m.chest}
          onChange={(v) => setM({ ...m, chest: v })}
        />
      </div>
      <Footer>
        <PrimaryButton
          label="Save measurements"
          disabled={!any}
          onPress={() => {
            const prev = log.today.measurements ?? null;
            log.set({
              measurements: {
                waist: Number(m.waist) || 0,
                hips: Number(m.hips) || 0,
                chest: Number(m.chest) || 0,
              },
            });
            report({ title: "Measurements saved", undo: () => log.set({ measurements: prev }) });
          }}
        />
      </Footer>
    </div>
  );
}
