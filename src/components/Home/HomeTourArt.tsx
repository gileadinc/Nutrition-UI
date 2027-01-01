"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { AppImage } from '@/components/AppImage'
import { Icon, type IconName } from '@/components/Icon'
import { useReducedMotion } from '@/lib/hooks'

/**
 * The pictures in the Home tour, ported one for one from the Flutter app's
 * `home_tour.dart` (`_FanArt`, `_FlowArt` and the six `_Art*` widgets). Sizes
 * and positions are the Dart's. The sheet supplies one shared entrance.
 */

const WELCOME_DISH = '/assets/tour/welcome-dish.webp'

const cardShadow = 'shadow-[0_5px_18px_rgb(20_27_52/0.03)]'

/** A fixed-size drawing that shrinks to the room it has (`BoxFit.scaleDown`). */
export function ScaleDown({ width, height, children }: { width: number; height: number; children: ReactNode }) {
  const [el, setEl] = useState<HTMLDivElement | null>(null)
  const [scale, setScale] = useState(1)
  useEffect(() => {
    if (!el || typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(([entry]) => {
      const w = entry.contentRect.width
      if (w > 0) setScale(Math.min(1, w / width))
    })
    watch.observe(el)
    return () => watch.disconnect()
  }, [el, width])
  return (
    <div ref={setEl} aria-hidden className="flex w-full justify-center overflow-visible" style={{ height: height * scale }}>
      <div className="relative shrink-0" style={{ width, height, transform: `scale(${scale})`, transformOrigin: 'top center' }}>
        {children}
      </div>
    </div>
  )
}

/** A real dish photo with the app's own chips popping out around it. */
export function FanArt() {
  const chip = (
    left: number,
    top: number,
    icon: IconName,
    label: string,
    color: string,
    wash: string,
  ) => (
    <span
      className={`absolute flex items-center gap-1.5 rounded-[18px] bg-white py-[5px] pl-1.5 pr-3 ${cardShadow}`}
      style={{ left, top }}
    >
      <span className="flex size-[26px] items-center justify-center rounded-full" style={{ background: wash }}>
        <Icon name={icon} size={15} color={color} />
      </span>
      <span className="whitespace-nowrap text-[13px] leading-4 type-button text-brand-navy">{label}</span>
    </span>
  )
  return (
    <ScaleDown width={300} height={170}>
      <span
        className="absolute left-[75px] top-[10px] size-[150px] rounded-full bg-[#F7F7F7]"
      />
      <span className="absolute left-[81px] top-[16px] flex size-[138px] items-center justify-center">
        <AppImage src={WELCOME_DISH} alt="" sizes="138px" className="relative size-[138px] max-w-none object-contain" priority />
      </span>
      {chip(0, 34, 'forkSpoon', 'Log food', 'var(--color-accent-ink)', 'var(--color-badge-apricot)')}
      {chip(212, 60, 'droplet', '8oz', 'var(--color-water-ink)', 'var(--color-water-soft)')}
      {chip(34, 116, 'runner', '20min', 'var(--color-brand-navy)', 'var(--color-navy-soft)')}
    </ScaleDown>
  )
}

/** Three clear actions without decorative meters or duplicate controls. */
export function FlowArt() {
  const steps: { icon: IconName; label: string; detail: string }[] = [
    { icon: 'plusSign', label: 'Open Log Your Day', detail: 'Start a quick log.' },
    { icon: 'riceBowl', label: 'Choose what to log', detail: 'A meal, water, activity, or another metric.' },
    { icon: 'checkCircle', label: 'Save your entry', detail: 'See your day update.' },
  ]
  return <ol className="mx-auto mt-3 flex w-full max-w-sm flex-col gap-2 text-left">
    {steps.map((step, index) => <li key={step.label} className="flex min-h-[64px] items-center gap-3 rounded-2xl border border-border-default bg-surface-card px-3 py-2.5">
      <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-navy-soft text-brand-navy"><Icon name={step.icon} size={22} color="currentColor" /></span>
      <span className="min-w-0 flex-1"><span className="block text-sm type-item-title text-brand-navy">{step.label}</span><span className="mt-0.5 block text-xs leading-4 text-text-secondary">{step.detail}</span></span>
      <span aria-hidden className="shrink-0 text-xs tabular-nums type-item-title text-text-secondary">{index + 1}</span>
    </li>)}
  </ol>
}

/** Shared Stroke Rounded illustrations keep the spotlight height stable. */
export function StopArt({ id }: { id: string }) {
  if (!['cards', 'profile', 'hack', 'cook', 'track', 'ask'].includes(id)) return null
  return (
    <div aria-hidden className="mx-auto w-full max-w-[300px]">
      <img src={`/brand/tour-${id}.svg`} alt="" width={300} height={104} className="h-auto w-full" />
    </div>
  )
}
