/** Motion uses seconds. CSS equivalents live in styles/tokens.css. */
const ease = [0.22, 1, 0.36, 1] as const
export const PRESS = { type: 'tween', duration: 0.15, ease } as const
export const CHANGE = { type: 'tween', duration: 0.21, ease } as const
export const ENTER = { type: 'tween', duration: 0.28, ease } as const
export const RECEIPT = { type: 'tween', duration: 0.32, ease } as const
export const INSTANT = { duration: 0 } as const
