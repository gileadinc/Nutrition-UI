"use client";

import { useEffect, useRef, useState } from 'react'
import { Icon, type IconName } from '@/components/Icon'
import { toast } from '@/lib/store'
import { cn } from '@/lib/utils'
import { clock, durationOf } from './cookStep'

/** Shared pieces of the cook flow */

/** A round white header control with a hairline. */
export const COOK_ROUND = 'flex shrink-0 items-center justify-center rounded-full border border-border-default bg-white text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:text-text-neutral-400'

/** A round check that fills when on; the tick appears, so it is never colour alone. */
export function CookCheck({ checked }: { checked: boolean }) {
  return (
    <span aria-hidden className={cn('flex size-7 shrink-0 items-center justify-center rounded-full border-[1.5px] motion-safe:transition-colors', checked ? 'border-selected bg-selected text-on-selected' : 'border-border-default')}>
      {checked && <Icon name="tick" size={15} color="currentColor" />}
    </span>
  )
}

export function CookPill({ label, icon }: { label: string; icon?: IconName }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-navy-soft px-2.5 py-1.5 text-[0.8125rem] type-item-title leading-4 text-primary">
      {icon && <Icon name={icon} size={14} color="currentColor" />}
      {label}
    </span>
  )
}

/* ------------------------------------------------------------------ timers */

export type StepClock = { preset: number | null; remaining: number; running: boolean; done: boolean }
type Clocks = Record<number, StepClock>

const MAX_SECONDS = 4 * 3600

/**
 * Every step's timer, held above the steps so moving on does not stop one: a
 * pot left simmering on step 3 keeps counting on step 5.
 */
export function useCookTimers(steps: string[], onDone: (step: number) => void) {
  const [clocks, setClocks] = useState<Clocks>({})
  const announced = useRef(new Set<number>())
  const running = Object.entries(clocks)
    .filter(([, c]) => c.running)
    .map(([step, c]) => ({ step: Number(step), remaining: c.remaining }))
    .sort((a, b) => a.remaining - b.remaining)
  const ticking = running.length > 0

  useEffect(() => {
    if (!ticking) return
    const id = window.setInterval(() => {
      setClocks((prev) =>
        Object.fromEntries(
          Object.entries(prev).map(([step, c]) => {
            if (!c.running) return [step, c]
            const remaining = Math.max(0, c.remaining - 1)
            return [step, { ...c, remaining, running: remaining > 0, done: remaining === 0 }]
          }),
        ),
      )
    }, 1000)
    return () => window.clearInterval(id)
  }, [ticking])

  useEffect(() => {
    for (const [key, c] of Object.entries(clocks)) {
      const step = Number(key)
      if (!c.done) announced.current.delete(step)
      else if (!announced.current.has(step)) {
        announced.current.add(step)
        onDone(step)
      }
    }
  }, [clocks, onDone])

  const fresh = (step: number): StepClock => {
    const preset = durationOf(steps[step])
    return { preset, remaining: preset ?? 0, running: false, done: false }
  }
  const change = (step: number, next: (c: StepClock) => Partial<StepClock>) =>
    setClocks((prev) => {
      const c = prev[step] ?? fresh(step)
      return { ...prev, [step]: { ...c, ...next(c) } }
    })

  return {
    running,
    has: (step: number) => clocks[step] !== undefined,
    clockFor: (step: number) => clocks[step] ?? fresh(step),
    open: (step: number) => change(step, () => ({})),
    /** A saved session's time left on a step, paused. */
    restore: (step: number, seconds: number) => change(step, () => ({ remaining: seconds, running: false, done: false })),
    toggle: (step: number) => change(step, (c) => (c.remaining > 0 ? { running: !c.running, done: false } : {})),
    /** Taking time off a running clock down to zero finishes it. */
    add: (step: number, seconds: number) =>
      change(step, (c) => {
        const remaining = Math.max(0, c.remaining + seconds)
        return remaining === 0 && c.running ? { remaining, running: false, done: true } : { remaining, done: seconds > 0 ? false : c.done }
      }),
    set: (step: number, seconds: number) => change(step, (c) => (c.running ? {} : { remaining: Math.min(MAX_SECONDS, Math.max(0, seconds)), done: false })),
    reset: (step: number) => change(step, (c) => ({ remaining: c.preset ?? 0, running: false, done: false })),
  }
}

export type CookTimers = ReturnType<typeof useCookTimers>

export const announceTimer = (step: number, text: string, here: boolean, go: () => void) =>
  toast.success('Timer done', { body: `Step ${step + 1} · ${text}`, duration: 0, action: here ? undefined : { label: 'Go to step', run: go } })

const SIZE = 220
const STROKE = SIZE / 12
const RADIUS = SIZE / 2 - STROKE
const at = (turn: number, r: number) => ({ x: SIZE / 2 + Math.sin(turn * 2 * Math.PI) * r, y: SIZE / 2 - Math.cos(turn * 2 * Math.PI) * r })

function caption(c: StepClock): string {
  if (c.done) return 'Time’s up'
  if (c.running) return `Ready at ${new Date(Date.now() + c.remaining * 1000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
  return c.remaining > 0 ? 'Tap to start' : 'Drag to set'
}

/** A sixty-minute dial: drag round it to set the minutes, tap it to start or pause. */
function CookDial({ value, onToggle, onSetMinutes }: { value: StepClock; onToggle: () => void; onSetMinutes: (minutes: number) => void }) {
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const turn = value.done ? 1 : Math.min(1, value.remaining / 3600)
  const ink = value.done ? 'var(--color-accent)' : 'var(--color-teal-400)'
  const knob = at(turn, RADIUS)
  const idle = !value.running

  const setFrom = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    let angle = Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2) + Math.PI / 2
    if (angle < 0) angle += Math.PI * 2
    const minutes = Math.round((angle / (Math.PI * 2)) * 60) || (angle > Math.PI ? 60 : 1)
    if (minutes * 60 !== value.remaining) onSetMinutes(minutes)
  }

  return (
    <div className="relative size-[220px]">
      {/* The pointer surface; the buttons under it do the same for a keyboard. */}
      <svg
        aria-hidden
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="size-full touch-none cursor-pointer overflow-visible"
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, y: e.clientY, moved: false }
          e.currentTarget.setPointerCapture?.(e.pointerId)
        }}
        onPointerMove={(e) => {
          const from = drag.current
          if (!from || !idle) return
          if (!from.moved && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 6) return
          from.moved = true
          setFrom(e)
        }}
        onPointerUp={() => {
          if (drag.current && !drag.current.moved && value.remaining > 0) onToggle()
          drag.current = null
        }}
        onPointerCancel={() => (drag.current = null)}
      >
        {idle &&
          Array.from({ length: 60 }, (_, i) => {
            const long = i % 5 === 0
            const a = at(i / 60, RADIUS + STROKE * (long ? 1.05 : 0.9))
            const b = at(i / 60, RADIUS + STROKE * 1.35)
            return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--color-primary)" strokeOpacity=".14" strokeWidth={long ? 2.2 : 1.2} strokeLinecap="round" />
          })}
        <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke="var(--color-primary)" strokeOpacity=".08" strokeWidth={STROKE} />
        {turn > 0 && <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} pathLength="100" fill="none" stroke={ink} strokeWidth={STROKE} strokeLinecap="round" strokeDasharray={`${turn * 100} 100`} transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`} />}
        {idle && !value.done && <circle cx={knob.x} cy={knob.y} r={STROKE * 0.95} fill="#fff" stroke={ink} strokeWidth="2" />}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span role="timer" aria-label="Time remaining" className={cn('text-[3.25rem] type-numeral leading-[1.05] tracking-[-1.8px] tabular-nums', value.done ? 'text-accent-ink' : 'text-primary')}>{clock(value.remaining)}</span>
        <span className={cn('mt-0.5 text-[0.8125rem] leading-[17px]', value.done ? 'type-button text-accent-ink' : 'type-meta text-text-secondary')}>{caption(value)}</span>
      </div>
    </div>
  )
}

export function StepTimerCard({ timers, step }: { timers: CookTimers; step: number }) {
  const value = timers.clockFor(step)
  const big = cn(COOK_ROUND, 'size-14 text-base type-button')
  return (
    <section
      aria-label="Step timer"
      className={cn('flex flex-col items-center rounded-3xl bg-white px-4 pb-4 pt-3', value.running ? 'border-[1.5px] border-teal-400' : value.done ? 'border-[1.5px] border-accent' : 'border border-border-divider')}
    >
      <div className="flex w-full items-center gap-2">
        <Icon name="timer" size={18} color="var(--color-primary)" />
        <h2 className="flex-1 text-[0.9375rem] type-button leading-5 text-primary">{value.preset !== null ? 'Timer · from this step' : 'Timer'}</h2>
        <button type="button" aria-label="Reset timer" onClick={() => timers.reset(step)} className={cn(COOK_ROUND, 'size-11')}><Icon name="refresh" size={18} color="currentColor" /></button>
      </div>
      <div className="mt-2"><CookDial value={value} onToggle={() => timers.toggle(step)} onSetMinutes={(m) => timers.set(step, m * 60)} /></div>
      <div className="mt-4 flex w-full items-center gap-3">
        <button type="button" aria-label="Take off a minute" disabled={value.remaining === 0} onClick={() => timers.add(step, -60)} className={big}>−1</button>
        <button
          type="button"
          disabled={value.remaining === 0}
          onClick={() => timers.toggle(step)}
          className="flex h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-primary text-base type-button text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:bg-primary-soft disabled:text-text-secondary"
        >
          <Icon name={value.running ? 'pause' : 'play'} size={16} color="currentColor" />
          {value.running ? 'Pause' : value.done ? 'Start again' : 'Start'}
        </button>
        <button type="button" aria-label="Add a minute" onClick={() => timers.add(step, 60)} className={big}>+1</button>
      </div>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {[5, 10, 15].map((m) => (
          <button key={m} type="button" onClick={() => timers.add(step, m * 60)} className="h-11 rounded-full border border-border-default px-4 text-sm type-item-title text-text-primary focus-visible:outline-2 focus-visible:outline-focus">+{m} min</button>
        ))}
      </div>
    </section>
  )
}
