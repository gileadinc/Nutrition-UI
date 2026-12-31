"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  CenteredShell,
  DetailPageSkeleton,
  Icon,
  PrimaryButton,
  SecondaryButton,
  StatePanel,
  usePortionSheet,
} from "@/components";
import { ProductCardImage } from "@/components/Cards/ProductCard";
import {
  announceTimer,
  COOK_ROUND,
  CookCheck,
  CookPill,
  StepTimerCard,
  useCookTimers,
} from "@/components/Cook/CookWidgets";
import { clock, durationOf, ingredientsIn } from "@/components/Cook/cookStep";
import { Sheet } from "@/components/Sheet/Sheet";
import { getErrorMessage } from "@/lib/api";
import { Link, useBack, useNavigate, useParams } from "@/lib/nav";
import { toast, useCookingProgress, useRecipe, useRequireAccount, useShoppingList } from "@/lib/store";
import { useMyRating } from "@/lib/store/ratings";
import { cn } from "@/lib/utils";
import { toRecipeVM, type RecipeVM } from "./adapt";

function useCookRecipe(): { recipe: RecipeVM | null; loading: boolean; node: React.ReactNode } {
  const { id = "" } = useParams<{ id: string }>();
  const { data, error, isLoading } = useRecipe(id);
  if (isLoading && !data) return { recipe: null, loading: true, node: <DetailPageSkeleton /> };
  if (!data)
    return {
      recipe: null,
      loading: false,
      node: (
        <CenteredShell>
          <StatePanel
            icon="search"
            title="That Recipe Isn't Here"
            body={
              error
                ? getErrorMessage(error)
                : "It may have been removed from the catalogue, or the link may be out of date."
            }
            primary={{ label: "Browse recipes", to: "/recipes" }}
            secondary={{ label: "Go to Home", to: "/home" }}
          />
        </CenteredShell>
      ),
    };
  return { recipe: toRecipeVM(data), loading: false, node: null };
}

/* ------------------------------------------------------------- 1. get ready */

/** `/recipes/:id/ingredients` — tick what you have, send the rest to the shopping list. */
export function IngredientsChecklistScreen() {
  const { recipe, node } = useCookRecipe()
  const navigate = useNavigate()
  const requireAccount = useRequireAccount()
  const [have, setHave] = useState<number[]>([])
  const shopping = useShoppingList()
  const back = useBack("/recipes")

  if (!recipe) return <>{node}</>
  const shoppingList = shopping.items

  const total = recipe.ingredients.length
  const listed = (name: string) => shoppingList.some((item) => item.name.toLowerCase() === name.toLowerCase())
  const missing = recipe.ingredients.filter((_, i) => !have.includes(i))
  const toAdd = missing.filter((name) => !listed(name))
  const allHave = missing.length === 0

  const addMissing = () => {
    if (!requireAccount('The shopping list')) return
    const added = shopping.add(toAdd, recipe.title, { recipeId: recipe.id })
    toast.success(added === 1 ? '1 ingredient added' : `${added} ingredients added`, {
      body: `From ${recipe.title}.`,
      action: { label: 'Open list', run: () => navigate('/shopping-list') },
    })
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[78rem] flex-col bg-white md:min-h-[calc(100dvh-65px)]">
      <header className="flex items-center justify-between gap-3 border-b border-border-divider px-5 py-3 md:px-8">
        <button type="button" aria-label="Back to recipe" onClick={back} className={cn(COOK_ROUND, 'size-11')}><Icon name="arrowBack" size={20} /></button>
        <span className="flex-1 text-[0.8125rem] type-item-title text-text-secondary">Cooking preparation</span>
        <Link to="/shopping-list" aria-label={shoppingList.length === 0 ? 'Shopping list' : `Shopping list, ${shoppingList.length} items`} className={cn(COOK_ROUND, 'relative size-11 text-primary')}>
          <Icon name="shoppingCart" size={20} />
          {shoppingList.length > 0 && <span aria-hidden className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-[5px] text-[0.625rem] type-button text-white">{shoppingList.length}</span>}
        </Link>
      </header>
      <section aria-label="Cooking preparation" className="flex-1 px-5 pb-8 pt-5 md:px-8 md:pt-7">
        <div className="flex min-w-0 items-center gap-4 rounded-[20px] border border-border-divider bg-surface-card p-3.5 md:gap-6 md:p-4">
          <div className="relative size-[88px] shrink-0 overflow-hidden rounded-xl bg-food-photo-bg sm:size-28"><ProductCardImage src={recipe.image} sizes="112px" className="size-full" /></div>
          <div className="min-w-0 flex-1">
            <h1 className="break-words text-xl type-section-title leading-tight text-primary sm:text-[1.65rem]">{recipe.title}</h1>
            <p className="mt-1 text-[0.8125rem] type-meta leading-5 text-text-secondary">{[recipe.time, recipe.badge, `${recipe.steps.length} steps`].filter(Boolean).join(" · ")}</p>
            <p className="mt-1.5 text-[0.8125rem] type-meta leading-5 text-text-secondary">Check what you have before you start.</p>
          </div>
        </div>
        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(16rem,.7fr)] lg:gap-6">
          <section aria-labelledby="cook-ready-title" className="min-w-0 overflow-hidden rounded-[20px] border border-border-divider bg-white">
            <div className="px-4 pb-4 pt-4 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <h2 id="cook-ready-title" className="text-lg type-section-title text-primary">Get Ready</h2>
                <button type="button" onClick={() => setHave(allHave ? [] : recipe.ingredients.map((_, i) => i))} className="min-h-11 shrink-0 whitespace-nowrap rounded-full px-3 text-sm type-button text-primary">{allHave ? 'Clear all' : 'I have everything'}</button>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-1 text-[0.8125rem] type-meta text-text-secondary">
                <p aria-live="polite" className="type-item-title text-primary">{have.length} of {total} ready</p>
                <p>{missing.length === 0 ? 'Checked' : `${missing.length} to check`}</p>
              </div>
            </div>
            <ul className="divide-y divide-border-divider border-t border-border-divider px-4 sm:px-5">
              {recipe.ingredients.map((name, i) => { const on = have.includes(i); return (
                <li key={`${name}-${i}`}>
                  <button type="button" role="checkbox" aria-checked={on} aria-label={name} onClick={() => setHave(on ? have.filter(x => x !== i) : [...have, i])} className="flex min-h-14 w-full items-center gap-3 rounded-xl px-1 py-2.5 text-left hover:bg-navy-soft">
                    <CookCheck checked={on} />
                    <span className={cn('min-w-0 flex-1 break-words text-[0.9375rem] type-item-title leading-5', on ? 'text-text-secondary' : 'text-text-primary')}>{name}</span>
                    {!on && listed(name) && <CookPill label="On your list" />}
                  </button>
                </li>
              ) })}
            </ul>
          </section>
          <div className="min-w-0 space-y-4">
            {!allHave && <section aria-label="Missing ingredients" className="rounded-[20px] border border-border-divider bg-surface-card p-4 sm:p-5">
              <div className="flex items-center gap-2.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-ink"><Icon name="shoppingCart" size={20} /></span>
                <div className="min-w-0"><h2 className="text-base type-section-title text-primary">{missing.length === 1 ? '1 thing to pick up' : `${missing.length} things to pick up`}</h2><p className="text-[0.8125rem] type-meta text-text-secondary">{toAdd.length === 0 ? 'Already on your shopping list' : `${toAdd.length} not on your shopping list`}</p></div>
              </div>
              <ul aria-label="Not ready" className="my-3 space-y-1.5 pl-1 text-[0.8125rem] type-meta text-text-secondary">
                {missing.slice(0,4).map((name,i) => <li key={`${name}-${i}`} className="flex items-start gap-2"><span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-navy-300"/><span className="min-w-0 flex-1 break-words">{name}</span>{listed(name) && <span className="shrink-0 text-[0.6875rem] text-primary">On list</span>}</li>)}
                {missing.length > 4 && <li className="pl-3.5">+{missing.length - 4} more</li>}
              </ul>
              <SecondaryButton label={toAdd.length === 0 ? 'Open shopping list' : `Add ${toAdd.length} to shopping list`} className="text-[0.8125rem]" onPress={toAdd.length === 0 ? () => navigate('/shopping-list') : addMissing} />
            </section>}
            {allHave && <section className="rounded-[20px] border border-border-divider bg-navy-soft p-4 text-brand-navy"><p className="flex items-center gap-2 text-sm type-section-title"><Icon name="checkCircle" size={20} />You have everything you need.</p></section>}
            <details className="group rounded-[20px] border border-border-divider bg-white p-4 sm:p-5">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm type-button text-primary focus-visible:outline-2 focus-visible:outline-focus [&::-webkit-details-marker]:hidden"><span className="flex min-w-0 items-center gap-2"><Icon name="task" size={18} /><span>Preview Method</span><span className="text-[0.75rem] type-meta text-text-secondary">{recipe.steps.length} steps</span></span><Icon name="chevronDown" size={18} className="shrink-0 motion-safe:transition-transform group-open:rotate-180" /></summary>
              <ol className="mt-3 space-y-2">
                {recipe.steps.map((text, i) => (
                  <li key={`${i}-${text}`} className="flex gap-2.5 text-[0.8125rem] leading-5 text-text-primary">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-navy-soft text-xs type-display text-primary">{i + 1}</span>
                    <span className="min-w-0 flex-1">{text}</span>
                  </li>
                ))}
              </ol>
            </details>
          </div>
        </div>
      </section>
      <footer className="sticky bottom-0 z-20 flex flex-col gap-2 border-t border-border-divider bg-white px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:flex-row sm:items-center sm:px-8">
        <p className="flex-1 text-center text-[0.8125rem] type-meta text-text-secondary sm:text-left">{allHave ? 'Everything is ready' : `${have.length} of ${total} checked. You can start any time.`}</p>
        <PrimaryButton label="Start cooking" className="sm:max-w-sm" onPress={() => navigate(`/recipes/${recipe.id}/cook`)} />
      </footer>
    </div>
  )
}

/* ------------------------------------------------------------------ 2. cook */

const EYEBROW = 'text-[0.8125rem] type-button leading-[17px]'

/** `/recipes/:id/cook` — one step at a time. */
export function CookingModeScreen() {
  const { recipe, node } = useCookRecipe()
  if (!recipe) return <>{node}</>
  if (recipe.steps.length === 0)
    return (
      <CenteredShell>
        <StatePanel
          icon="info"
          title="No Steps Yet"
          body="This recipe doesn't have a method to follow."
          primary={{ label: "Back to recipe", to: `/recipes/${recipe.id}` }}
        />
      </CenteredShell>
    )
  return <CookingMode key={recipe.id} recipe={recipe} />
}

function CookingMode({ recipe }: { recipe: RecipeVM }) {
  const navigate = useNavigate()
  const { steps } = recipe
  const [step, setStep] = useState(0)
  /** Ingredients that have gone in, by their place in the recipe: one list for every step and the overview. */
  const [used, setUsed] = useState<number[]>([])
  const [sheet, setSheet] = useState<'leave' | 'overview' | 'done' | null>(null)
  const leaveTitle = useId()
  const touch = useRef<{ x: number; y: number } | null>(null)
  const last = steps.length - 1
  const go = useCallback((index: number) => setStep(Math.min(last, Math.max(0, index))), [last])
  const timers = useCookTimers(
    steps,
    useCallback((done: number) => announceTimer(done, steps[done], done === step, () => go(done)), [steps, step, go]),
  )

  // Pick up where a saved session left off, once it has loaded.
  const progress = useCookingProgress(recipe.id)
  const [resumed, setResumed] = useState(false)
  if (progress.resume && !resumed) {
    const at = Math.min(last, Math.max(0, progress.resume.currentStep))
    setResumed(true)
    setStep(at)
    if (progress.resume.timerSecondsRemaining != null) timers.restore(at, progress.resume.timerSecondsRemaining)
  }
  const current = timers.has(step) ? timers.clockFor(step) : null
  const remaining = current?.remaining
  const running = current?.running ?? false
  useEffect(() => {
    // While a timer runs, every tenth second is enough.
    if (sheet === 'done' || (running && (remaining ?? 0) % 10 !== 0)) return
    progress.save({ recipeId: recipe.id, currentStep: step, timerSecondsRemaining: remaining, completed: false })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- save when the step or its timer changes
  }, [step, remaining, running])
  const finish = () => {
    progress.save({ recipeId: recipe.id, currentStep: step, completed: true }, true)
    setSheet('done')
  }

  const toggleUsed = (i: number) => setUsed(used.includes(i) ? used.filter((x) => x !== i) : [...used, i])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]')) return
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable="true"]')) return
      if (event.key === 'ArrowRight') setStep((s) => Math.min(last, s + 1))
      if (event.key === 'ArrowLeft') setStep((s) => Math.max(0, s - 1))
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [last])

  const text = steps[step]
  const names = ingredientsIn(text, recipe.ingredients)
  const others = timers.running.filter((t) => t.step !== step)
  const showTimer = durationOf(text) !== null || timers.has(step)
  const toRecipe = () => navigate(`/recipes/${recipe.id}`)

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[78rem] flex-col bg-white md:min-h-[calc(100dvh-85px)] md:px-4 lg:px-6">
      <header className="sticky top-0 z-20 border-b border-border-divider bg-white md:top-0">
        <div className="flex items-center gap-3 px-5 pb-1 pt-2">
          <button type="button" aria-label="Close" onClick={() => (step > 0 || timers.running.length > 0 ? setSheet('leave') : toRecipe())} className={cn(COOK_ROUND, 'size-12')}>
            <Icon name="close" size={20} color="currentColor" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[0.6875rem] type-meta leading-[14px] tracking-normal text-text-secondary">CookThis!</p>
            <p className="truncate text-base type-button leading-[21px] tracking-[-0.2px] text-primary">{recipe.title}</p>
            <p className="text-[0.8125rem] type-meta leading-[17px] tracking-normal text-text-secondary">Step {step + 1} of {steps.length}</p>
          </div>
          <button type="button" aria-label="Steps and Ingredients" onClick={() => setSheet('overview')} className={cn(COOK_ROUND, 'size-12 md:hidden')}>
            <Icon name="task" size={20} color="currentColor" />
          </button>
        </div>
        <div role="group" aria-label={`Step ${step + 1} of ${steps.length}`} className="flex gap-1 px-5 py-1">
          {steps.map((_, i) => (
            <button key={i} type="button" aria-label={`Go to step ${i + 1}`} aria-current={i === step ? 'step' : undefined} onClick={() => go(i)} className="min-w-0 flex-1 py-3.5 focus-visible:outline-2 focus-visible:outline-focus lg:py-2">
              <span aria-hidden className={cn("hidden pb-2 text-left text-xs type-item-title lg:block", i === step ? "text-brand-navy" : "text-text-secondary")}>Step {i+1}</span>
              <span className={cn('block h-[5px] rounded-full motion-safe:transition-colors', i < step ? 'bg-primary' : i === step ? 'bg-accent' : 'bg-primary/10')} />
            </button>
          ))}
        </div>
        {others.length > 0 && (
          <div role="group" aria-label="Running Timers" className="rail-scroll flex items-center gap-2 overflow-x-auto px-5 pb-2">
            <span className="shrink-0 text-[0.75rem] type-item-title text-text-secondary">Running Timers</span>
            {others.map((t) => (
              <button key={t.step} type="button" onClick={() => go(t.step)} className="flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-navy-soft px-3 text-sm type-item-title tabular-nums text-brand-navy">
                <Icon name="timer" size={16} color="var(--color-primary)" />
                Step {t.step + 1} · {clock(t.remaining)}
              </button>
            ))}
          </div>
        )}
      </header>

      <div
        className="grid flex-1 content-start gap-5 px-5 pb-6 pt-4 sm:px-6 md:grid-cols-[minmax(0,1.35fr)_minmax(15rem,.85fr)] md:items-start md:gap-4 lg:gap-6 lg:pt-6"
        onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
        onTouchEnd={(e) => {
          const from = touch.current
          touch.current = null
          // The dial is dragged; a drag on it is not a swipe between steps.
          if (!from || (e.target as Element).closest('svg.touch-none')) return
          const dx = e.changedTouches[0].clientX - from.x
          if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(e.changedTouches[0].clientY - from.y)) go(step + (dx < 0 ? 1 : -1))
        }}
      >
        <div className="min-w-0 space-y-4">
          <section aria-label="Current cooking instruction" className="min-w-0 rounded-[22px] border border-border-divider bg-navy-soft p-5 lg:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="inline-flex items-center gap-2 text-[0.8125rem] type-item-title text-primary"><span aria-hidden className="size-2 rounded-full bg-accent-graphic"/>Step {String(step + 1).padStart(2, '0')}</p>
              {!showTimer && <button type="button" onClick={() => timers.open(step)} className="inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-border-default bg-white px-3 text-[0.8125rem] type-button text-primary"><Icon name="timer" size={17} />Add a timer</button>}
              {showTimer && <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1.5 text-[0.75rem] type-meta text-primary"><Icon name="timer" size={15}/>Timer</span>}
            </div>
            <h1 className="mt-3 max-w-[34ch] break-words text-[1.75rem] type-section-title leading-[1.28] tracking-[-0.6px] text-primary lg:text-[2rem] xl:text-[2.25rem]">{text}</h1>
          </section>

          {/* A timed step puts its actual countdown directly below the instruction.
              The timer instance stays keyed to the current step in useCookTimers,
              so jump/next/previous won't reset a running countdown. */}
          {showTimer && <div aria-label="Current step timer" className="min-w-0"><StepTimerCard timers={timers} step={step} /></div>}
          {names.length > 0 && (
            <section aria-label="Ingredients for This Step" className="rounded-[20px] border border-border-divider pb-1.5">
              <div className="flex items-center gap-2 px-4 pb-1.5 pt-3.5">
                <Icon name="kitchenUtensils" size={18} color="var(--color-primary)" />
                <h2 className="flex-1 text-[0.9375rem] type-button leading-5 text-primary">For This Step</h2>
                <p className="text-[0.8125rem] type-meta text-text-secondary">{names.filter(n => used.includes(recipe.ingredients.indexOf(n))).length} of {names.length}</p>
              </div>
              {names.map(name => { const i = recipe.ingredients.indexOf(name); return <UsedRow key={name} name={name} used={used.includes(i)} onToggle={() => toggleUsed(i)} className="px-4" /> })}
            </section>
          )}

        {step < last && (
          <button type="button" onClick={() => go(step + 1)} className="flex w-full items-center gap-2 rounded-2xl border border-border-divider bg-white px-4 py-3 text-left">
            <span className="min-w-0 flex-1">
              <span className={cn(EYEBROW, 'block text-text-secondary')}>Up next · step {step + 2}</span>
              <span className="mt-1 block min-w-0 break-words text-sm type-body leading-5 text-text-primary">{steps[step + 1]}</span>
            </span>
            <Icon name="chevronRight" size={18} color="var(--color-text-secondary)" />
          </button>
        )}
        </div>
        <aside aria-label="Steps and Ingredients" className="hidden min-w-0 rounded-[20px] border border-border-divider bg-white p-3.5 md:sticky md:top-32 md:block lg:p-4">
          <h2 className="text-base type-section-title text-primary">Steps and Ingredients</h2>
          <CookOverview recipe={recipe} current={step} used={used} onToggle={toggleUsed} onStep={go} />
        </aside>
      </div>

      <div className="sticky bottom-0 z-20 flex gap-3 border-t border-border-divider bg-white px-5 lg:justify-end pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
        <button type="button" aria-label="Previous step" disabled={step === 0} onClick={() => go(step - 1)} className={cn(COOK_ROUND, 'size-14 disabled:text-text-primary')}>
          <Icon name="arrowBack" size={20} color="currentColor" />
        </button>
        <PrimaryButton className="lg:max-w-sm" label={step === last ? 'Finish' : 'Next step'} onPress={() => (step === last ? finish() : go(step + 1))} />
      </div>

      {sheet === 'leave' && (
        <Sheet labelledBy={leaveTitle} onClose={() => setSheet(null)}>
          <h2 id={leaveTitle} className="pt-4 text-lg type-section-title leading-6 text-brand-navy">Stop Cooking?</h2>
          <p className="mb-4 mt-2 text-base type-body leading-[21px] tracking-[-0.2px] text-text-secondary">
            {timers.running.length > 0 ? 'A timer is still running. Leaving stops it.' : `You’re on step ${step + 1} of ${steps.length}. You can pick the recipe up again any time.`}
          </p>
          <PrimaryButton label="Keep cooking" onPress={() => setSheet(null)} />
          <button type="button" onClick={toRecipe} className="mt-2 min-h-12 w-full text-base type-button text-error-ink focus-visible:outline-2 focus-visible:outline-focus">Leave recipe</button>
        </Sheet>
      )}
      {sheet === 'overview' && (
        <OverviewSheet recipe={recipe} current={step} used={used} onToggle={toggleUsed} onClose={() => setSheet(null)} onStep={(i) => { setSheet(null); go(i) }} />
      )}
      {sheet === 'done' && <CookDoneSheet recipe={recipe} onClose={toRecipe} />}
    </div>
  )
}

/** An ingredient you can tick as it goes in; struck through once it has. */
function UsedRow({ name, used, onToggle, className }: { name: string; used: boolean; onToggle: () => void; className?: string }) {
  return (
    <button type="button" role="checkbox" aria-checked={used} aria-label={name} onClick={onToggle} className={cn('flex min-h-[52px] w-full items-center gap-3.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus', className)}>
      <CookCheck checked={used} />
      <span className={cn('min-w-0 flex-1 text-base type-item-title leading-[21px] tracking-[-0.2px]', used ? 'text-text-neutral-500 line-through' : 'text-text-primary')}>{name}</span>
    </button>
  )
}

/** Every step and every ingredient in one drawer. */
function OverviewSheet({ recipe, current, used, onStep, onToggle, onClose }: { recipe: RecipeVM; current: number; used: number[]; onStep: (i: number) => void; onToggle: (i: number) => void; onClose: () => void }) {
  const titleId = useId()
  return <Sheet labelledBy={titleId} onClose={onClose}>
    <h2 id={titleId} className="sr-only">Steps and Ingredients</h2>
    <CookOverview recipe={recipe} current={current} used={used} onStep={onStep} onToggle={onToggle} />
  </Sheet>
}

/** One shared overview body keeps phone drawer and desktop rail in sync. */
function CookOverview({recipe, current, used, onStep, onToggle}: {recipe: RecipeVM; current:number; used:number[]; onStep:(i:number)=>void; onToggle:(i:number)=>void}) {
  const [tab, setTab] = useState<'Steps' | 'Ingredients'>('Steps')
  return (
    <>
      <div role="group" aria-label="Show" className="mt-3 flex rounded-full bg-navy-soft p-1">
        {(['Steps', 'Ingredients'] as const).map((label) => (
          <button key={label} type="button" aria-pressed={tab === label} onClick={() => setTab(label)} className={cn('min-h-11 min-w-0 flex-1 whitespace-nowrap rounded-full text-[0.8125rem] type-button focus-visible:outline-2 focus-visible:outline-focus', tab === label ? 'bg-white text-primary shadow-card' : 'text-text-secondary')}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'Steps' ? (
        <ol className="mt-3 space-y-1">
          {recipe.steps.map((text, i) => (
            <li key={`${i}-${text}`}>
              <button type="button" aria-current={i === current ? 'step' : undefined} onClick={() => onStep(i)} className={cn("flex min-h-14 w-full items-start gap-2.5 rounded-xl p-2 text-left hover:bg-navy-soft focus-visible:outline-2 focus-visible:outline-focus", i === current && "bg-navy-soft ring-1 ring-border-default")}>
                <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-full text-xs type-display', i === current ? 'bg-primary text-white' : 'bg-navy-soft text-primary')}>
                  {i + 1}
                </span>
                <span className={cn('line-clamp-3 min-w-0 flex-1 text-[0.8125rem] leading-5', i === current ? 'type-button' : 'type-body', i < current ? 'text-text-secondary' : 'text-text-primary')}>{text}</span>
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <div className="mt-3"><p className="mb-1 px-2 text-[0.8125rem] type-meta text-text-secondary">{used.length} of {recipe.ingredients.length} ingredients used</p>{recipe.ingredients.map((name, i) => <UsedRow key={`${name}-${i}`} name={name} used={used.includes(i)} onToggle={() => onToggle(i)} className="px-2" />)}</div>
      )}
    </>
  )
}

/* ------------------------------------------------------------------ 3. done */

/** The success message, as a drawer: a rating, logging the meal, and the ways on. */
function CookDoneSheet({ recipe, onClose }: { recipe: RecipeVM; onClose: () => void }) {
  const navigate = useNavigate()
  const titleId = useId()
  const portion = usePortionSheet({ context: 'cook' })
  const { mine, submit } = useMyRating(recipe.id)
  const rating = mine?.rating ?? 0
  return (
    <>
      <Sheet labelledBy={titleId} onClose={onClose} className="px-6">
        <div className="flex flex-col items-center pt-6 text-center">
          <span className="flex size-[72px] items-center justify-center rounded-full bg-brand-teal-soft"><Icon name="checkCircle" size={36} color="var(--color-teal-800)" /></span>
          <h1 id={titleId} className="mt-4 text-[1.75rem] type-display leading-[38px] tracking-[-0.98px] text-primary">Nice Work</h1>
          <p className="mt-1.5 text-base type-body leading-[21px] tracking-[-0.2px] text-text-secondary">You cooked {recipe.title}.<br />Add it to today’s log.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <CookPill label={`${recipe.steps.length} steps`} />
            <CookPill label={`${Math.round(recipe.calories)}kcal`} icon="fire" />
          </div>
          <fieldset className="mt-5">
            <legend className="mx-auto text-base type-button leading-[21px] tracking-[-0.2px] text-text-primary">How did it turn out?</legend>
            <div className="flex justify-center">
              {[1, 2, 3, 4, 5].map((value) => (
                <button key={value} type="button" aria-label={`Rate ${value} of 5`} aria-pressed={rating === value} onClick={() => void submit(value, mine?.review ?? '')} className="flex size-12 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-focus">
                  <Icon name="star" size={30} color={value <= rating ? 'var(--color-badge-gold)' : 'var(--color-border-default)'} />
                </button>
              ))}
            </div>
            {rating > 0 && <p role="status" className="text-[0.8125rem] type-meta tracking-normal text-text-secondary">Rated {rating} of 5</p>}
          </fieldset>
        </div>
        <div className="mt-5 flex flex-col">
          <PrimaryButton label="Log this meal" onPress={() =>
              portion.open({
                id: recipe.id,
                title: recipe.title,
                subtitle: recipe.time,
                calories: recipe.calories,
                protein: recipe.protein,
                carbs: recipe.carbsKnown ? recipe.carbs : null,
                fat: recipe.fatKnown ? recipe.fat : null,
                carbsEstimated: recipe.carbsEstimated,
                fatEstimated: recipe.fatEstimated,
                sourceType: 'recipe',
              })
            } />
          <SecondaryButton label="Cook it again" className="mt-3 text-base" onPress={() => navigate(`/recipes/${recipe.id}/ingredients`, { replace: true })} />
          <button type="button" onClick={() => navigate(`/recipes/${recipe.id}`)} className="min-h-12 text-base type-button tracking-[-0.2px] text-primary focus-visible:outline-2 focus-visible:outline-focus">Back to recipe</button>
        </div>
      </Sheet>
      {portion.sheet}
    </>
  )
}

/** `/recipes/:id/cook/complete` — the same drawer, for its address. */
export function CookingCompleteScreen() {
  const { recipe, node } = useCookRecipe()
  const navigate = useNavigate()
  if (!recipe) return <>{node}</>
  return <CookDoneSheet recipe={recipe} onClose={() => navigate(`/recipes/${recipe.id}`)} />
}
