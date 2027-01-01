"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { AppImage } from '@/components/AppImage'
import { Icon } from '@/components/Icon'
import { FanArt, FlowArt, StopArt } from './HomeTourArt'
import { useReducedMotion } from '@/lib/hooks'
const cookthis = '/assets/tour/cookthis.png'
const forkthis = '/assets/tour/forkthis-logo.png'
const hackthis = '/assets/tour/hackthis.png'
const logthis = '/assets/wordmarks/logthis.webp'

/**
 * The first-run Home tour, as the Flutter app has it (`home_tour.dart`): a
 * welcome drawer, then the page frosted to glass with one thing left sharp at
 * a time, a white card gliding from each to the next, and a closing drawer
 * that shows logging your day in three taps.
 *
 * Spotlight stops whose target is not on screen at this width (the phone's
 * cards, say, on a desktop) are left out.
 */
export type TourStop = {
  id: string
  kind: 'sheet' | 'spot'
  /** `data-tour` value of the element to light. */
  anchor?: string
  title: string
  body: string
  /** The closing drawer's wash. */
  tint?: string
  /** A wordmark shown in place of the title, which stays as its label. */
  logo?: { src: string; width: number; height: number }
  /** How wide the line of copy runs before it wraps. */
  bodyWidth?: number
  /** Whether a spotlight card offers "Skip Tour". */
  skippable?: boolean
  primary?: string
  secondary?: string
  /** Corner radius of the lit area, and how far it stands off the target. */
  radius?: number
  pad?: number
}

export const HOME_TOUR_STOPS: TourStop[] = [
  { id: 'welcome', kind: 'sheet', title: 'Welcome to ForkThis!', body: 'A 30-second look around.', primary: 'Start the tour' },
  { id: 'cards', kind: 'spot', anchor: 'cards', title: 'Start Here', body: 'Log your day, eat out or cook at home.', radius: 22, pad: 8 },
  { id: 'profile', kind: 'spot', anchor: 'profile', title: 'Your Profile', body: 'Your plan, saved items, and logs.', radius: 40, pad: -2 },
  { id: 'hack', kind: 'spot', anchor: 'hack', title: 'HackThis!', body: 'Learn how to order out while you hit your goals!', logo: { src: hackthis, width: 84, height: 53 }, bodyWidth: 240, radius: 14, pad: 2 },
  { id: 'cook', kind: 'spot', anchor: 'cook', title: 'CookThis!', body: 'Filter by your goals and how much time you have to cook!', logo: { src: cookthis, width: 94, height: 65 }, bodyWidth: 240, radius: 14, pad: 2 },
  { id: 'track', kind: 'spot', anchor: 'track', title: 'LogThis!', body: 'Log meals, water, movement, medication, sleep, and more!', logo: { src: logthis, width: 92, height: 64 }, bodyWidth: 265, skippable: false, radius: 14, pad: 2 },
  { id: 'ask', kind: 'spot', anchor: 'ask', title: 'Ask ForkThis!', body: 'Ask about food or your goals.', skippable: false, radius: 40, pad: 6 },
  { id: 'flow', kind: 'sheet', title: 'Log Your Day in Three Taps', body: 'Choose what to log, add the details, and save.', primary: 'Try it', secondary: 'Done' },
]

type Box = { x: number; y: number; w: number; h: number }

const visible = (el: HTMLElement) =>
  typeof el.checkVisibility === 'function' ? el.checkVisibility() : true

/** The first on-screen element carrying this `data-tour` key. */
export function findTourAnchor(key: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${key}"]`)) {
    if (visible(el)) return el
  }
  return null
}

/** The frost with a rounded window cut out of it; no window = frosted all over. */
const framePath = (vw: number, vh: number, b: Box, r: number) => {
  // With no window this is still a path: unclipped, Chrome can drop the blur.
  if (b.w < 1 || b.h < 1) return `path("M0 0H${vw}V${vh}H0Z")`
  const rr = Math.min(r, b.w / 2, b.h / 2)
  const { x, y, w, h } = b
  return (
    `path(evenodd, "M0 0H${vw}V${vh}H0Z ` +
    `M${x + rr} ${y}H${x + w - rr}A${rr} ${rr} 0 0 1 ${x + w} ${y + rr}V${y + h - rr}` +
    `A${rr} ${rr} 0 0 1 ${x + w - rr} ${y + h}H${x + rr}A${rr} ${rr} 0 0 1 ${x} ${y + h - rr}` +
    `V${y + rr}A${rr} ${rr} 0 0 1 ${x + rr} ${y}Z")`
  )
}

const CARD_W = 370
const FOCUSABLE = 'button:not([disabled]), a[href], input, [tabindex]:not([tabindex="-1"])'

export function HomeTour({ onClose, onTry }: { onClose: () => void; onTry?: () => void }) {
  const reduce = useReducedMotion()
  // The route now fades in place. Measure once the anchors have committed.
  const [stops, setStops] = useState<TourStop[] | null>(null)
  useEffect(() => {
    const lead = requestAnimationFrame(
      () => setStops(HOME_TOUR_STOPS.filter((s) => s.kind === 'sheet' || (s.anchor && findTourAnchor(s.anchor)))),
    )
    return () => cancelAnimationFrame(lead)
  }, [reduce])
  if (!stops) return null
  return <Tour stops={stops} reduce={reduce} onClose={onClose} onTry={onTry} />
}

function Tour({
  stops,
  reduce,
  onClose,
  onTry,
}: {
  stops: TourStop[]
  reduce: boolean
  onClose: () => void
  onTry?: () => void
}) {
  const [index, setIndex] = useState(0)
  const stop = stops[index]
  const last = index === stops.length - 1
  const sheet = stop.kind === 'sheet'
  const headingRef = useRef<HTMLHeadingElement>(null)
  const frostRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLElement>(null)
  const [cardH, setCardH] = useState(280)
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight })
  const [lit, setLit] = useState<Box | null>(null)

  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  const stopRef = useRef(stop)
  useEffect(() => {
    stopRef.current = stop
  }, [stop])

  // The window and the ring glide toward the current target every frame, so
  // they follow it through a scroll or a resize as well as between steps.
  const cur = useRef<Box>({ x: window.innerWidth / 2, y: window.innerHeight / 2, w: 0, h: 0 })
  useEffect(() => {
    let raf = 0
    let prev = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(now - prev, 50)
      prev = now
      const s = stopRef.current
      const c = cur.current
      let t: Box
      const el = s.kind === 'spot' && s.anchor ? findTourAnchor(s.anchor) : null
      if (el) {
        const r = el.getBoundingClientRect()
        const pad = s.pad ?? 0
        t = { x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 }
      } else {
        // A drawer closes the window where it was.
        t = { x: c.x + c.w / 2, y: c.y + c.h / 2, w: 0, h: 0 }
      }
      const k = reduce ? 1 : 1 - Math.pow(0.002, dt / 520)
      c.x += (t.x - c.x) * k
      c.y += (t.y - c.y) * k
      c.w += (t.w - c.w) * k
      c.h += (t.h - c.h) * k
      if (Math.abs(t.w - c.w) < 0.4) c.w = t.w
      if (Math.abs(t.h - c.h) < 0.4) c.h = t.h
      const vw = window.innerWidth
      const vh = window.innerHeight
      const radius = s.radius ?? 16
      if (frostRef.current) frostRef.current.style.clipPath = framePath(vw, vh, c, radius)
      const ring = ringRef.current
      if (ring) {
        ring.style.opacity = c.w > 2 && c.h > 2 ? '1' : '0'
        ring.style.transform = `translate(${c.x}px, ${c.y}px)`
        ring.style.width = `${Math.max(c.w, 0)}px`
        ring.style.height = `${Math.max(c.h, 0)}px`
        ring.style.borderRadius = `${Math.min(radius, c.w / 2, c.h / 2)}px`
      }
      if (el) setLit((p) => (p && Math.abs(p.x - t.x) < 0.5 && Math.abs(p.y - t.y) < 0.5 && Math.abs(p.w - t.w) < 0.5 ? p : t))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [reduce])

  useEffect(() => {
    const onResize = () => setVp({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    const returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null
    // Everything on the page except the tour's own portal goes inert while it is open.
    const behind = Array.from(document.body.children).filter(
      (el) => !el.hasAttribute('data-home-tour') && !el.hasAttribute('inert'),
    )
    const previousOverflow = document.body.style.overflow
    behind.forEach((el) => el.setAttribute('inert', ''))
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        closeRef.current()
        return
      }
      const panel = cardRef.current ?? sheetRef.current
      if (event.key === '/') { event.preventDefault(); event.stopPropagation(); return }
      if (event.key !== 'Tab' || !panel) return
      const controls = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE))
      const first = controls[0], lastControl = controls[controls.length - 1]
      if (!first || !lastControl) return
      const active = document.activeElement
      if (event.shiftKey && (active === first || active === headingRef.current || !panel.contains(active))) {
        event.preventDefault(); lastControl.focus()
      } else if (!event.shiftKey && (active === lastControl || !panel.contains(active))) {
        event.preventDefault(); first.focus()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      document.body.style.overflow = previousOverflow
      behind.forEach((el) => el.removeAttribute('inert'))
      window.removeEventListener('keydown', onKey, true)
      if (returnTo?.isConnected) requestAnimationFrame(() => {
        if (!document.querySelector('[role="dialog"][aria-modal="true"]')) returnTo.focus()
      })
    }
  }, [])

  // Focus follows the step so a screen reader announces each one.
  const focused = useRef(-1)
  useEffect(() => {
    if (focused.current === index) return
    focused.current = index
    headingRef.current?.focus({ preventScroll: true })
  })

  // The card's own height decides where it sits (above or below its target),
  // so it is measured whenever it changes size, not only between steps.
  useLayoutEffect(() => {
    const el = cardRef.current
    if (sheet || !el) return
    setCardH(el.offsetHeight)
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(() => setCardH(el.offsetHeight))
    watch.observe(el)
    return () => watch.disconnect()
  }, [sheet])

  // Leaving a drawer for a spotlight, a picture of it slides away (460ms, as in Flutter).
  const sheetRef = useRef<HTMLElement>(null)
  const slideAway = () => {
    const el = sheetRef.current
    if (reduce || !el || typeof el.animate !== 'function' || stops[index + 1]?.kind === 'sheet') return
    const ghost = el.cloneNode(true) as HTMLElement
    for (const node of [ghost, ...ghost.querySelectorAll<HTMLElement>('*')]) {
      node.removeAttribute('id')
      node.style.animation = 'none'
    }
    ghost.removeAttribute('role')
    ghost.setAttribute('aria-hidden', 'true')
    ghost.setAttribute('inert', '')
    ghost.style.pointerEvents = 'none'
    el.parentElement?.appendChild(ghost)
    ghost.animate([{ translate: '0 0' }, { translate: '0 110%' }], {
      duration: 280,
      easing: 'cubic-bezier(0.32, 0, 0.67, 0)',
      fill: 'forwards',
    }).onfinish = () => ghost.remove()
  }

  const next = () => {
    if (!last) {
      if (sheet) slideAway()
      return setIndex(index + 1)
    }
    onClose()
    onTry?.()
  }

  // Where the spotlight card sits: beside a target at the left edge of a wide
  // screen (the sidebar), else below it in the top half, else above it.
  const place = (): CSSProperties => {
    const b = lit ?? { x: vp.w / 2, y: vp.h / 2, w: 0, h: 0 }
    const w = Math.min(CARD_W, vp.w - 32)
    const side = vp.w >= 768 && b.x + b.w / 2 < vp.w * 0.25
    const below = b.y + b.h / 2 < vp.h / 2
    let left: number
    let top: number
    if (side) {
      left = b.x + b.w + 16
      top = b.y + b.h / 2 - cardH / 2
    } else {
      left = b.x + b.w / 2 - w / 2
      top = below ? b.y + b.h + 14 : b.y - 14 - cardH
    }
    left = Math.max(16, Math.min(left, vp.w - w - 16))
    top = Math.max(16, Math.min(top, vp.h - cardH - 16))
    return { width: w, left, top, '--tour-from': below ? '10px' : '-10px' } as CSSProperties
  }

  // A card arriving from a drawer fades in; one following the spotlight glides.
  const fresh = index === 0 || stops[index - 1].kind === 'sheet'
  const welcome = stop.id === 'welcome'

  return createPortal(
    <div data-home-tour className="tour-still fixed inset-0 z-[60]">
      {/* Catches taps, so the page underneath stays still. */}
      <div className="absolute inset-0 touch-none" aria-hidden />
      <div
        ref={frostRef}
        aria-hidden
        className="tour-dim pointer-events-none absolute inset-0 bg-text-secondary/30 backdrop-blur-[7px]"
      />
      <div
        ref={ringRef}
        aria-hidden
        className="pointer-events-none absolute left-0 top-0 border-[1.5px] border-white/90 opacity-0"
      >
        {!sheet && (
          <span
            key={stop.id}
            className="tour-pulse absolute rounded-[inherit] border-2 border-white opacity-0"
            style={{ inset: 0 }}
          />
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        Step {index + 1} of {stops.length}
      </p>

      {sheet ? (
        <section
          ref={sheetRef}
          key={stop.id}
          role="dialog"
          aria-modal="true"
          aria-labelledby="home-tour-title"
          className="tour-rise absolute inset-x-0 bottom-0 mx-auto max-h-[calc(100dvh-8px)] w-full overflow-y-auto rounded-t-[32px] px-6 pb-[calc(10px+env(safe-area-inset-bottom))] pt-2.5 text-center shadow-[0_-10px_40px_rgb(27_58_107/0.165)] md:bottom-auto md:top-1/2 md:max-w-[28rem] md:-translate-y-1/2 md:rounded-[32px]"
          style={{ background: stop.tint ? `color-mix(in srgb, ${stop.tint} 15%, white)` : '#fff' }}
        >
          <span aria-hidden className="mx-auto block h-1 w-10 rounded-sm bg-border-default" />
          {welcome && <div className="mt-3.5"><FanArt /></div>}
          {welcome && (
            <AppImage src={forkthis} alt="" priority className="mx-auto mt-3.5 h-[81px] w-[99px] object-cover" />
          )}
          <h2
            id="home-tour-title"
            ref={headingRef}
            tabIndex={-1}
            className="mt-3.5 text-2xl leading-8 type-display text-brand-navy outline-none"
          >
            {stop.title}
          </h2>
          <p className={`text-[0.9375rem] leading-5 type-body text-text-secondary ${welcome ? 'mt-3.5' : 'mt-1.5'}`}>
            {stop.body}
          </p>
          {!welcome && <FlowArt />}
          <button
            type="button"
            onClick={next}
            className={`flex h-[52px] w-full items-center justify-center rounded-full bg-primary text-base type-button text-white transition-transform active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${welcome ? 'mt-3.5' : 'mt-[18px]'}`}
          >
            {stop.primary ?? 'Next'}
          </button>
          <div className="flex justify-center py-0.5">
            {index > 0 && !last && (
              <button
                type="button"
                onClick={() => setIndex(index - 1)}
                className="h-11 min-w-16 rounded-full px-3 text-[0.9375rem] type-button text-primary"
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className={`h-11 min-w-16 rounded-full px-3 ${welcome ? 'text-[13px] text-text-secondary' : 'text-sm type-button text-primary/[0.72]'}`}
            >
              {stop.secondary ?? 'Skip tour'}
            </button>
          </div>
        </section>
      ) : (
        <section
          ref={cardRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="home-tour-title"
          data-testid="home-tour-dialog"
          data-tour-step={stop.id}
          className={`${fresh ? 'tour-arrive ' : ''}absolute flex max-h-[calc(100dvh-32px)] min-h-0 flex-col overflow-hidden rounded-[28px] bg-white text-center shadow-[0_8px_24px_rgb(20_27_52/0.10)]`}
          style={place()}
        >
          {/* Keyed so the bump replays on every step. */}
          <div
            key={stop.id}
            className={`tour-bump max-h-[calc(100dvh-32px)] overflow-y-auto rounded-[28px] bg-white px-5 pt-4 text-center shadow-[0_8px_24px_rgb(20_27_52/0.10)] ${stop.skippable === false ? 'pb-4' : 'pb-1'}`}
          >
            <StopArt id={stop.id} />
            <div className="mt-2.5">
              {stop.logo ? (
                <h2
                  id="home-tour-title"
                  ref={headingRef}
                  tabIndex={-1}
                  aria-label={stop.title}
                  className="tour-text outline-none"
                >
                  <AppImage
                    src={stop.logo.src}
                    alt=""
                    priority
                    className="mx-auto object-contain"
                    style={{ width: stop.logo.width, height: stop.logo.height }}
                  />
                </h2>
              ) : (
                <h2
                  id="home-tour-title"
                  ref={headingRef}
                  tabIndex={-1}
                  className="tour-text text-xl leading-[26px] type-display text-brand-navy outline-none"
                >
                  {stop.title}
                </h2>
              )}
              <p
                className="tour-text mx-auto mt-1 text-sm leading-5 type-body text-text-secondary"
                style={{ maxWidth: stop.bodyWidth }}
              >
                {stop.body}
              </p>
            </div>
            <button
              type="button"
              onClick={next}
              className="mt-3 mb-0.5 inline-flex h-11 items-center gap-1.5 rounded-full border border-primary pl-[22px] pr-[18px] text-[0.9375rem] type-button text-primary transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              Next
              <Icon name="chevronRight" size={16} color="currentColor" />
            </button>
            {stop.skippable !== false && (
              <div className="py-0.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-11 min-w-[88px] rounded-full px-3 text-[13px] text-text-secondary"
                >
                  Skip tour
                </button>
              </div>
            )}
          </div>
        </section>
      )}
    </div>,
    document.body,
  )
}
