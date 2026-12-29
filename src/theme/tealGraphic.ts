import { COLORS } from './tokens'

/** Dark teal is the readable chart line and text alias; bright ForkThis teal
 * is used directly for filled data marks with no contrasting outline. */
export const isTealMetric = (color: string) => color.toLowerCase() === COLORS.metricTeal.toLowerCase() || color === 'var(--color-metric-teal)' || color === 'var(--color-metric-teal-graphic)' || color.toLowerCase() === COLORS.metricTealGraphic.toLowerCase()
export const tealGraphicFill = (color: string) => isTealMetric(color) ? COLORS.metricTealGraphic : color
