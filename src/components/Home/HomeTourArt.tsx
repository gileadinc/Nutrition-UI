"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { AppImage } from '@/components/AppImage'
import { Icon } from '@/components/Icon'
import { useReducedMotion } from '@/lib/hooks'
import type { IconName } from '@/components/Icon'
const cookPlate = '/assets/tour/cook-plate.png'

/**
 * The pictures in the Home tour, ported one for one from the Flutter app's
 * `home_tour.dart` (`_FanArt`, `_FlowArt` and the six `_Art*` widgets). Sizes
 * and positions are the Dart's; the timings are its animation spans.
 */

const DISH = '/img/dishes-white/chipotle-chicken-bowl'

/** An entrance that pops out from `scale` once, `delay` ms in. */
const pop = (delay: number, ms: number, scale = 0.6, x = 0, y = 0): CSSProperties =>
  ({
    animation: `tour-pop ${ms}ms cubic-bezier(0.34, 1.56, 0.64, 1) ${delay}ms backwards`,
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
    <div aria-hidden className="relative mx-auto h-[170px] w-[300px]">
      <span
        className="absolute left-[75px] top-[10px] size-[150px] rounded-full bg-navy-soft"
        style={pop(0, 500, 0.5)}
      />
      <span className="absolute left-[91px] top-[26px] flex size-[118px] items-center justify-center" style={pop(100, 700, 0.7)}>
        <span className={`absolute inset-0 rounded-full bg-white ${cardShadow}`} />
        <span className="relative block size-[104px] overflow-hidden rounded-[19px]">
          <AppImage src={DISH} alt="" sizes="104px" className="size-full object-cover" priority />
        </span>
      </span>
      {chip(0, 34, pop(600, 600, 0.6, 60, 20), 'forkSpoon', '455kcal', 'var(--color-accent)', 'var(--color-badge-apricot)')}
      {chip(212, 60, pop(840, 600, 0.6, -60, 6), 'droplet', '8oz', 'var(--color-water)', 'var(--color-water-soft)')}
      {chip(34, 116, pop(1080, 600, 0.6, 50, -24), 'runner', '20 min', 'var(--color-primary)', 'var(--color-primary-soft)')}
    </div>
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

/** A words-only pill at its place in a picture. `delay` is a span of 1000ms. */
function Pill({ delay, left, top, label }: { delay: number; left: number; top: number; label: string }) {
  return (
    <span
      className={`absolute whitespace-nowrap rounded-[14px] bg-white px-2.5 py-1.5 text-[11.5px] leading-4 type-button-secondary text-brand-navy ${cardShadow}`}
      style={{ left, top, ...pop(120 + delay * 1000, 400) }}
    >
      {label}
    </span>
  )
}

/** The three Home cards in miniature, fanned. */
function ArtCards() {
  const tiles = [
    { top: 'var(--color-navy-soft)', bottom: 'var(--color-primary-soft)', x: 89, y: 49.8, deg: 9 },
    { top: '#ffffff', bottom: 'var(--color-badge-apricot)', x: 150, y: 49, deg: 0 },
    { top: '#f7a569', bottom: 'var(--color-badge-apricot)', x: 214.3, y: 53.8, deg: -9 },
  ]
  return (
    <ScaleDown width={326} height={104}>
      {tiles.map((t, i) => (
        <span key={i} className="absolute h-[72px] w-[54px]" style={{ left: t.x - 27, top: t.y - 36, ...pop(120 + i * 100, 500, 1, 0, 18) }}>
          <span
            className="relative block size-full rounded-xl"
            style={{ background: `linear-gradient(${t.top}, ${t.bottom})`, transform: `rotate(${t.deg}deg)` }}
          >
            <span className="absolute left-2 top-[46px] h-1 w-[30px] rounded-sm bg-white/70" />
            <span className="absolute left-2 top-[55px] h-1 w-5 rounded-sm bg-white/70" />
          </span>
        </span>
      ))}
    </ScaleDown>
  )
}

/** The profile button with the places it opens, floating around it. */
function ArtProfile() {
  return (
    <ScaleDown width={326} height={88}>
      <span
        className="absolute left-[122px] top-4 flex size-14 items-center justify-center rounded-full bg-water-soft"
        style={pop(120, 450, 0.55)}
      >
        <Icon name="userCircle" size={32} color="var(--color-brand-navy)" />
      </span>
      <Pill delay={0.22} left={45} top={10.5} label="Your plan" />
      <Pill delay={0.36} left={166} top={4.5} label="Saved" />
      <Pill delay={0.5} left={172} top={51.5} label="Settings" />
    </ScaleDown>
  )
}

/** One restaurant pick, the way HackThis! shows it, and the swap it saves. */
function ArtDish() {
  return (
    <ScaleDown width={250} height={92}>
      <span className="absolute left-[30px] top-[37px] h-[58px] w-[190px] rounded-[18px] bg-white/50" />
      <span className="absolute left-5 top-[27px] h-[58px] w-[210px] rounded-[18px] bg-white/75" />
      <span className="absolute left-[9px] top-[9px] w-[232px]" style={pop(220, 450, 1, 0, 16)}>
        <span className={`flex items-center rounded-[20px] bg-white p-2 ${cardShadow}`}>
          <span className="block size-[50px] shrink-0 overflow-hidden rounded-full">
            <AppImage src={DISH} alt="" sizes="50px" className="size-full object-cover" priority />
          </span>
          <span className="ml-2.5 min-w-0 flex-1 text-left">
            <span className="block truncate text-[13px] leading-[18px] type-button text-brand-navy">Chicken bowl</span>
            <span className="mt-0.5 block truncate text-xs leading-4 text-text-secondary">Chipotle · 455kcal</span>
          </span>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-navy-soft" style={pop(720, 250, 0)}>
            <Icon name="heart" size={15} color="var(--color-accent)" />
          </span>
        </span>
      </span>
      <span
        className="absolute right-0 top-0 rounded-xl bg-accent-ink px-[9px] py-1 text-[11px] leading-4 type-display text-white"
        style={{ transformOrigin: 'bottom left', ...pop(620, 350, 0) }}
      >
        120kcal saved
      </span>
    </ScaleDown>
  )
}

/** A home-cooked plate with what CookThis! lets you filter by. */
function ArtCook() {
  return (
    <ScaleDown width={326} height={155}>
      <span className="absolute left-[86px] top-3 size-[139px]" style={pop(120, 450, 0.55)}>
        <AppImage src={cookPlate} alt="" className="size-full object-contain" priority />
      </span>
      <Pill delay={0.22} left={50} top={43} label="High protein" />
      <Pill delay={0.36} left={186} top={56} label="Lower calorie" />
      <Pill delay={0.5} left={181} top={97} label="Quick" />
    </ScaleDown>
  )
}

/** Today's three rings filling, a calorie count climbing beside them. */
function ArtTrack() {
  const reduce = useReducedMotion()
  const [p, setP] = useState(reduce ? 1 : 0)
  useEffect(() => {
    if (reduce) return
    let raf = 0
    const start = performance.now() + 220
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 800))
      setP(t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [reduce])
  const rings = [
    { to: 0.77, color: 'var(--color-accent)' },
    { to: 0.6, color: 'var(--color-water)' },
    { to: 0.43, color: 'var(--color-brand-navy)' },
  ]
  return (
    <ScaleDown width={326} height={122}>
      <div className="flex h-full items-center pl-[50px]">
        <svg viewBox="0 0 118 118" className="size-[118px] shrink-0 -rotate-90">
          {rings.map((ring, i) => {
            const r = 59 - 4 - i * 11.24
            const c = 2 * Math.PI * r
            return (
              <g key={ring.color} fill="none" stroke={ring.color} strokeWidth="8">
                <circle cx="59" cy="59" r={r} strokeOpacity="0.08" />
                {p > 0 && <circle cx="59" cy="59" r={r} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - ring.to * p)} />}
              </g>
            )
          })}
        </svg>
        <div className="ml-9 min-w-0 flex-1">
          <p className="text-[28px] leading-8 tracking-[-1.5px] type-display tabular-nums text-brand-navy">
            {Math.round(1840 * p).toLocaleString('en-US')}
          </p>
          <p className="text-xl leading-6 type-body text-text-secondary">kcal</p>
        </div>
      </div>
    </ScaleDown>
  )
}

/** A question and an answer, the way Ask ForkThis! shows them. */
function ArtAsk() {
  return (
    <div aria-hidden className="mx-auto w-[236px]">
      <div className="flex justify-end">
        <span
          className={`rounded-[14px] rounded-br bg-primary px-3 py-1.5 text-xs leading-4 text-white ${cardShadow}`}
          style={pop(120, 450, 1, 14)}
        >
          What should I eat tonight?
        </span>
      </div>
      <div className="relative mt-1.5 flex justify-start">
        <span
          className={`absolute left-0 top-0 flex gap-1 rounded-[14px] bg-white px-3 py-[9px] opacity-0 ${cardShadow}`}
          style={{ animation: 'tour-thinking 150ms linear 570ms' }}
        >
          {[0, 1, 2].map((i) => (
            <span key={i} className="size-[5px] rounded-full bg-text-secondary" />
          ))}
        </span>
        <span
          className={`flex max-w-[200px] items-center gap-2 text-left rounded-[14px] rounded-tl bg-white py-1.5 pl-2 pr-3 ${cardShadow}`}
          style={pop(720, 400, 1, -14)}
        >
          <span className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-accent/[0.22]">
            <Icon name="chefHat" size={13} color="var(--color-primary)" />
          </span>
          <span className="text-xs leading-4 text-primary">A grilled chicken bowl fits your day.</span>
        </span>
      </div>
    </div>
  )
}

export function StopArt({ id }: { id: string }) {
  switch (id) {
    case 'cards':
      return <ArtCards />
    case 'profile':
      return <ArtProfile />
    case 'hack':
      return <ArtDish />
    case 'cook':
      return <ArtCook />
    case 'track':
      return <ArtTrack />
    case 'ask':
      return <ArtAsk />
    default:
      return null
  }
}
