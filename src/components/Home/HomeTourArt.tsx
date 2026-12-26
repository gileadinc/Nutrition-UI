"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { AppImage } from '@/components/AppImage'
import { Icon, type IconName } from '@/components/Icon'
import { useReducedMotion } from '@/lib/hooks'

/**
 * The pictures in the Home tour, ported one for one from the Flutter app's
 * `home_tour.dart` (`_FanArt`, `_FlowArt` and the six `_Art*` widgets). Sizes
 * and positions are the Dart's; the timings are its animation spans.
 */

const WELCOME_DISH = '/img/figma-2026-11/onboarding/intro-phone-hack'

/** An entrance that pops out from `scale` once, `delay` ms in. */
const pop = (delay: number, ms: number, scale = 0.6, x = 0, y = 0): CSSProperties =>
  ({
    animation: `tour-pop ${ms}ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms backwards`,
    '--tour-scale': scale,
    '--tour-x': `${x}px`,
    '--tour-y': `${y}px`,
  }) as CSSProperties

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
    style: CSSProperties,
    icon: IconName,
    label: string,
    color: string,
    wash: string,
  ) => (
    <span
      className={`absolute flex items-center gap-1.5 rounded-[18px] bg-white py-[5px] pl-1.5 pr-3 ${cardShadow}`}
      style={{ left, top, ...style }}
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
        className="absolute left-[75px] top-[10px] size-[150px] rounded-full bg-navy-soft"
        style={pop(0, 500, 0.5)}
      />
      <span className="absolute left-[91px] top-[26px] flex size-[118px] items-center justify-center" style={pop(100, 700, 0.7)}>
        <AppImage src={WELCOME_DISH} alt="" sizes="118px" className="relative size-full object-contain drop-shadow-[0_3px_5px_rgb(27_58_107/0.10)]" priority />
      </span>
      {chip(0, 34, pop(160, 400, 0.8, 15, 8), 'forkSpoon', 'Meals', 'var(--color-accent-ink)', 'var(--color-accent-soft)')}
      {chip(212, 60, pop(240, 400, 0.8, -15, 6), 'droplet', 'Water', 'var(--color-water-ink)', 'var(--color-water-soft)')}
      {chip(34, 116, pop(320, 400, 0.8, 10, -8), 'runner', 'Activity', 'var(--color-metric-teal)', 'var(--color-metric-teal-soft)')}
    </ScaleDown>
  )
}

/** Logging your day: three steps lighting up, joined by a line that fills. */
export function FlowArt() {
  // The Dart waits 380ms for the drawer to land, then plays over 2800ms.
  const steps: { icon: IconName; label: string; tint: string; at: number }[] = [
    { icon: 'plusSign', label: 'Tap log your day', tint: 'var(--color-water)', at: 380 },
    { icon: 'riceBowl', label: 'Pick what to log', tint: 'var(--color-graphic)', at: 1388 },
    { icon: 'chartIncrease', label: 'See it fill in', tint: 'var(--color-accent-graphic)', at: 2396 },
  ]
  const C = 2 * Math.PI * 26
  return (
    <div aria-hidden className="flex w-full items-start">
      {steps.map((s, i) => (
        <div key={s.label} className="contents">
          <div className="flex min-w-0 flex-[3] flex-col items-center">
            <span className="relative flex size-14 items-center justify-center" style={pop(s.at, 448, 0.88)}>
              {i === steps.length - 1 && (
                <svg viewBox="0 0 56 56" className="absolute inset-0 -rotate-90">
                  <circle cx="28" cy="28" r="26" fill="none" stroke="var(--color-border-divider)" strokeWidth="3.5" />
                  <circle
                    cx="28"
                    cy="28"
                    r="26"
                    fill="none"
                    stroke={s.tint}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray={C}
                    strokeDashoffset={C * (1 - 0.72)}
                    style={{ animation: 'tour-arc 616ms cubic-bezier(0.22, 1, 0.36, 1) 2564ms backwards' }}
                  />
                </svg>
              )}
              <span
                className="flex size-[46px] items-center justify-center rounded-full text-primary"
                style={
                  {
                    background: `color-mix(in srgb, ${s.tint} 24%, white)`,
                    animation: `tour-step-wash 448ms linear ${s.at}ms backwards`,
                  } as CSSProperties
                }
              >
                <Icon name={s.icon} size={22} color="currentColor" />
              </span>
            </span>
            <span
              className="mt-2 text-center text-xs leading-[15px] type-button text-primary"
              style={{ animation: `tour-step-ink 448ms linear ${s.at}ms backwards` }}
            >
              {s.label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div className="flex-1 pt-[27px]">
              <div className="h-[3px] overflow-hidden rounded-sm bg-border-divider">
                <div
                  className="h-full origin-left rounded-sm bg-primary"
                  style={{ animation: `tour-fill 560ms linear ${s.at + 448}ms backwards` }}
                />
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

/** Shared Stroke Rounded illustrations keep the spotlight height stable. */
export function StopArt({ id }: { id: string }) {
  const reduced = useReducedMotion()
  if (!['cards', 'profile', 'hack', 'cook', 'track', 'ask'].includes(id)) return null
  return (
    <div aria-hidden className="mx-auto w-full max-w-[300px]" style={reduced ? undefined : pop(60, 300, .96)}>
      <img src={`/brand/tour-${id}.svg`} alt="" width={300} height={104} className="h-auto w-full" />
    </div>
  )
}
