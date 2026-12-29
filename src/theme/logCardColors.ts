type OverviewKey = string
import { COLORS } from './tokens'

/**
 * One soft ground and one AA-compliant ink for each metric card on LogThis!,
 * in orange, shades of navy and teal, with water blue for water,
 * and its detail history page (ported from Flutter `lib/theme/log_card_colors.dart`).
 *
 * Accent is the registered graphic colour; ink is the AA text colour.
 * White page/card surfaces stay neutral; fill is for small icon wells and controls.
 */
export type LogCardTone = {
  fill: string
  accent: string
  ink: string
  hairline: string
}

const tone = (fill: string, accent: string, ink = accent): LogCardTone => ({
  fill,
  accent,
  ink,
  hairline: `color-mix(in srgb, ${accent} 16%, ${fill})`,
})

export const LOG_CARD_COLORS = {
  calories: tone(COLORS.orange100, COLORS.accent, COLORS.accentInk),
  carbs: tone(COLORS.orange100, COLORS.accent, COLORS.accentInk),
  macros: tone(COLORS.navy50, COLORS.navy500),
  water: tone(COLORS.waterSoft, COLORS.waterGraphic, COLORS.water),
  limits: tone(COLORS.surfaceCard, COLORS.navy500),
  fat: tone(COLORS.metricTealSoft, COLORS.metricTeal),
  sugar: tone(COLORS.orange50, COLORS.accent, COLORS.accentInk),
  sodium: tone(COLORS.navy50, COLORS.navy400),
  activity: tone(COLORS.metricTealSoft, COLORS.metricTeal),
  body: tone(COLORS.navy100, COLORS.navy700),
  sleep: tone(COLORS.navy50, COLORS.navy400),
  medication: tone(COLORS.navy100, COLORS.navy600),
} as const satisfies Record<string, LogCardTone>

/** The pair a metric wears on its LogThis! card and behind it on `/track/insights/:metric`. */
export function logCardToneForMetric(key: OverviewKey | string): LogCardTone {
  switch (key) {
    case 'calories':
    case 'meals':
      return LOG_CARD_COLORS.calories
    case 'carbs':
      return LOG_CARD_COLORS.carbs
    case 'protein':
    case 'macros':
      return LOG_CARD_COLORS.macros
    case 'fat':
    case 'saturatedFat':
      return LOG_CARD_COLORS.fat
    case 'sugar':
    case 'addedSugar':
      return LOG_CARD_COLORS.sugar
    case 'sodium':
      return LOG_CARD_COLORS.sodium
    case 'water':
      return LOG_CARD_COLORS.water
    case 'activity':
    case 'steps':
    case 'fiber':
      return LOG_CARD_COLORS.activity
    case 'weight':
    case 'bodyFat':
      return LOG_CARD_COLORS.body
    case 'sleep':
      return LOG_CARD_COLORS.sleep
    case 'medication':
      return LOG_CARD_COLORS.medication
    case 'limits':
      return LOG_CARD_COLORS.limits
    default:
      return LOG_CARD_COLORS.macros
  }
}
