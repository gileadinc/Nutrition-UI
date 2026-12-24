"use client";

// Ported from forkthis-web src/screens/onboarding/OnboardingCarousel.tsx (2026-12-24).
import { useEffect, useRef, type CSSProperties } from 'react'
import { useNavigate } from '@/lib/nav'
import { cn } from '@/lib/utils'
import { AppImage } from '@/components/AppImage'
import { PrimaryButton } from '@/components/Button'
import { useIsDesktop } from '@/lib/hooks'
import { useReducedMotion } from '@/lib/hooks'
const introCook = '/assets/intro/intro-cook.webp'
const introHack = '/assets/intro/intro-hack.webp'
const introTrack = '/assets/intro/intro-track.webp'

const STEPS = ['01 · Your goals', '02 · Your routine', '03 · Your plan']

/** The phone cards of the Flutter app (`onboarding_carousel.dart`, Figma 2:896).
 *  `art` is where the photo sits on a 240 × 421 card: left, top, width. */
export const phonePages = [
  { image: introCook, heading: 'CookThis!', ink: 'text-accent-ink', art: [-36.8, 37.4, 314.2, 253.5], body: 'From meal prep to family dinners, find low calorie, high protein recipes that work for your real life.' },
  { image: introHack, heading: 'HackThis!', ink: 'text-primary', art: [-8, 47.2, 256.9, 256.9], body: 'Restaurant hacks that allow you to eat healthier at the places you already love!' },
  { image: introTrack, heading: 'LogThis!', ink: 'text-accent', art: [-16.1, -66.8, 475.1, 356.3], body: 'ForkThis! allows you to customize your profile around your goals and move at your own pace by tracking meals, movement, and the habits that matter most to you!' },
]

/** One unit of the 240 × 421 card design: the photo keeps to the card's middle
 *  and shrinks on a card much shorter than the design's. */
const U = 'min(100cqw / 240, 100cqh / 421)'

const artStyle = ([left, top, width, height]: number[]): CSSProperties => ({
  left: `calc(50cqw + ${left - 120} * ${U})`,
  top: `calc(50cqh + ${top - 210.5} * ${U})`,
  width: `calc(${width} * ${U})`,
  height: `calc(${height} * ${U})`,
})

function IntroCard({ page, index, className }: { page: (typeof phonePages)[number]; index: number; className: string }) {
  return (
    <li
      role="group"
      aria-roledescription="slide"
      aria-label={`${index + 1} of ${phonePages.length}: ${page.heading}`}
      className={cn('relative overflow-hidden rounded-[18px] bg-navy-soft [container-type:size]', className)}
    >
      <span className="absolute block" style={artStyle(page.art)}>
        <AppImage src={page.image} alt="" priority className="size-full object-contain" />
      </span>
      <div className="absolute inset-x-[19px] bottom-[19px] text-center">
        <h2 aria-label={page.heading} className="text-[30px] font-bold leading-none tracking-[-1.2px] text-text-primary">
          <span className={page.ink}>{page.heading.replace('This!', '')}</span>This!
        </h2>
        <p className="mt-2 line-clamp-4 h-[54px] text-[10px] font-light leading-[1.3] tracking-[-0.1px] text-text-secondary">{page.body}</p>
      </div>
    </li>
  )
}

/** The quiz introduction on a phone: the whole of it fits the screen, button
 *  included, and the card strip steps on by itself every four seconds. */
function PhoneIntro() {
  const navigate = useNavigate()
  const reduce = useReducedMotion()
  const track = useRef<HTMLUListElement>(null)
  const touching = useRef(false)

  useEffect(() => {
    if (reduce) return
    const timer = window.setInterval(() => {
      const el = track.current
      if (!el || touching.current || !el.scrollTo) return
      const max = el.scrollWidth - el.clientWidth
      const offsets = Array.from(el.children, (c) => (c as HTMLElement).offsetLeft - 20)
      let next = offsets.find((o) => o > el.scrollLeft + 8) ?? 0
      if (next > max) next = max
      if (el.scrollLeft >= max - 8) next = 0
      el.scrollTo({ left: next, behavior: 'smooth' })
    }, 4000)
    return () => window.clearInterval(timer)
  }, [reduce])


  return (
    <main className="flex min-h-dvh w-full flex-col bg-auth-canvas pb-[calc(16px+env(safe-area-inset-bottom))] pt-4 [@media(min-height:610px)]:h-dvh">
      <header className="page-settle px-5">
        <h1 id="quiz-intro-heading" className="whitespace-pre-line text-[clamp(34px,10.945vw,44px)] font-semibold leading-none tracking-[-0.05em] text-primary">
          {'A plan that fits\nyour real life.'}
        </h1>
        <p className="mt-3 text-sm leading-5 tracking-[-0.4px] text-text-secondary">
          Tell us a little about your goals. We’ll turn your answers into a simple starting plan for meals, movement, and the days in between.
        </p>
      </header>

      <section
        aria-roledescription="carousel"
        aria-label="What you can do with ForkThis"
        data-testid="intro-carousel"
        className="mt-[15px] h-[calc(421px*var(--s))] min-h-0 [--s:calc(min(100vw,520px)/402px)] [@media(min-height:610px)]:h-auto [@media(min-height:610px)]:flex-1"
      >
        <ul
          ref={track}
          tabIndex={0}
          onPointerDown={() => {
            touching.current = true
          }}
          onPointerUp={() => {
            touching.current = false
          }}
          onPointerCancel={() => {
            touching.current = false
          }}
          className="relative flex h-full gap-2 overflow-x-auto px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {phonePages.map((page, i) => (
            <IntroCard key={page.heading} page={page} index={i} className="h-full w-[min(59.7vw,310px)] shrink-0" />
          ))}
        </ul>
      </section>

      <section aria-labelledby="next-two-minutes" className="page-settle mt-3.5 px-5">
        <div className="p-3">
          <h2 id="next-two-minutes" className="text-sm font-semibold leading-5 tracking-[-0.15px] text-text-primary">Your next two minutes</h2>
          <ul className="mt-3 flex gap-1.5">
            {STEPS.map((step) => {
              const [number, label] = step.split(' · ')
              return (
                <li key={step} className="flex h-[38px] min-w-0 flex-1 items-center justify-center rounded-lg border border-border-default px-1.5 text-[11px] leading-4 text-text-primary">
                  <span className="whitespace-nowrap"><span className="font-semibold text-primary">{number}</span> · {label}</span>
                </li>
              )
            })}
          </ul>
        </div>
        <div className="mt-3.5">
          <PrimaryButton label="Start your quiz" onPress={() => navigate('/questionnaire?step=dob')} className="w-full !rounded-[52px]" />
        </div>
      </section>
    </main>
  )
}

export function OnboardingCarousel() {
  const desktop = useIsDesktop()
  return desktop ? <DesktopIntro /> : <PhoneIntro />
}

const DESKTOP_STEPS = STEPS.map((step) => step.split(' · '))

/** Where each photo sits on its desktop card (Figma "Onboarding — Feature cards"). */
const deskCards = [
  { ink: 'text-intro-cook', card: 'flex-col', art: 'size-full object-contain' },
  { ink: 'text-intro-hack', card: 'flex-col', art: 'size-full object-contain scale-[1.07]' },
  // The metric tiles bleed off the top and right of the wide card.
  { ink: 'text-intro-log', card: 'col-span-2 flex-col', art: 'absolute bottom-[-58px] left-[25%] aspect-[4/3] w-[88%] max-w-none' },
]

function DesktopCard({ index }: { index: number }) {
  const page = phonePages[index]
  const look = deskCards[index]
  const wide = index === 2
  return (
    <li
      role="group"
      aria-roledescription="slide"
      aria-label={`${index + 1} of ${phonePages.length}: ${page.heading}`}
      className={cn('relative flex min-h-0 overflow-hidden rounded-[29.6px] bg-intro-card p-[clamp(16px,2.16vw,31px)]', look.card)}
    >
      {/* On the wide card the tiles follow the text, so a short screen never runs them into it. */}
      <span className={cn('block min-h-0 flex-1', wide && 'relative')}>
        <AppImage src={page.image} alt="" priority className={look.art} />
      </span>
      <div className="relative mt-2">
        <h2 aria-label={page.heading} className="text-[clamp(30px,3.47vw,50px)] font-bold leading-none tracking-[-0.04em] text-text-primary">
          <span className={look.ink}>{page.heading.replace('This!', '')}</span>This!
        </h2>
        <p className="mt-2 text-[clamp(12px,1.11vw,16px)] font-light leading-[1.31] tracking-[-0.011em] text-text-secondary">{page.body}</p>
      </div>
    </li>
  )
}

/** The same words and button as the phone: the three cards on the left, the
 *  headline and the way in on the right. */
function DesktopIntro() {
  const navigate = useNavigate()
  return (
    <main className="flex min-h-dvh w-full flex-col gap-8 bg-auth-canvas p-5 lg:grid lg:h-dvh lg:min-h-[640px] lg:grid-cols-[minmax(0,729fr)_minmax(0,671fr)] lg:gap-0">
      <section aria-roledescription="carousel" aria-label="What you can do with ForkThis" data-testid="intro-carousel" className="min-h-0">
        <ul className="grid h-[620px] grid-cols-2 lg:h-full grid-rows-[minmax(0,442fr)_minmax(0,355fr)] gap-3">
          {phonePages.map((page, i) => (
            <DesktopCard key={page.heading} index={i} />
          ))}
        </ul>
      </section>

      <div className="page-settle flex min-w-0 flex-col justify-end px-6 xl:px-10">
        <header className="pb-[19px]">
          <h1 id="quiz-intro-heading" className="text-[clamp(44px,5.28vw,76px)] font-semibold leading-[1.03] tracking-[-0.06em] text-primary">
            A plan that fits<br />your real life.
          </h1>
          <p className="mt-4 text-sm leading-5 text-text-secondary">
            Tell us a little about your goals. We’ll turn your answers into a simple starting plan for meals, movement, and the days in between.
          </p>
        </header>

        <section aria-labelledby="next-two-minutes">
          <h2 id="next-two-minutes" className="text-xs leading-4 text-text-primary">Your next two minutes</h2>
          <ul className="mt-[22px] flex flex-wrap gap-x-[13px] gap-y-1 text-xs leading-4">
            {DESKTOP_STEPS.map(([number, label]) => (
              <li key={number} className="flex gap-2.5">
                <span className="font-medium text-primary">{number}</span>
                <span className="text-text-primary">{label}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3.5">
            <PrimaryButton label="Start your quiz" onPress={() => navigate('/questionnaire?step=dob')} className="!h-[65px] w-full !rounded-[62px]" />
          </div>
          <p className="mt-3.5 pb-4 text-center text-sm leading-5 text-text-secondary">Free to start · No account needed</p>
        </section>
      </div>
    </main>
  )
}
