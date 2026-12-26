/**
 * Spring presets for the `motion` library (2026-09-27, wave 1). One place so
 * the FAB, the save heart and the floating label settle with the same feel.
 * Every caller gates these behind `useReducedMotion` from
 * `@/components/app/onboarding/motion`: under reduced motion nothing springs,
 * state changes land instantly.
 */

/** Press and hover on a floating control — motion.dev's FAB button spring. */
export const SPRING_PRESS = { type: 'spring', stiffness: 500, damping: 30 } as const

/** Entrances — softer, so a control arriving on screen does not snap. */
export const SPRING_ENTER = { type: 'spring', stiffness: 400, damping: 22 } as const

/** The floating label lifting out of the field. */
export const SPRING_LABEL = { type: 'spring', stiffness: 760, damping: 46, mass: 0.5 } as const

/** Reduced motion: the end state, with no tween. */
export const INSTANT = { duration: 0 } as const
