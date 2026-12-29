/**
 * Design tokens. Structure and type are ported from app-flutter-v2's Dart;
 * colour values are the Flutter review palette (`design-tokens/colors.json` in
 * the Flutter checkout, `palette.g.dart`). Flutter leads since 2026-12-22.
 */

export const COLORS = {
  // Grounds — the 70% (2026-09-24: warm cream retired)
  brandCream: '#FFFFFF',
  surfaceWhite: '#FFFFFF',
  surfaceCard: '#FFFFFF',
  authCanvas: '#FFFFFF',
  designOrange: '#FF7A00',
  brandWarmGray: '#F4F6F9',
  foodPhotoBackground: '#E8EAED',
  planCalories: '#E9EDF5',
  planProtein: '#FFE6D1',
  planFat: '#FBE4D4',
  planFiber: '#F0F3F8',
  planSodium: '#F6EBDD',
  planWater: '#E9F4FF',
  // Primary: navy
  primary: '#1B3A6B',
  primaryHover: '#173259',
  primaryPressed: '#132B4C',
  primarySoft: '#E9EDF5',
  onPrimary: '#FFFFFF',
  focus: '#1B3A6B',
  brandNavy: '#1B3A6B',
  navySoft: '#F0F3F8',
  // Legacy tealAction alias uses brand orange; graphic is muted data
  tealAction: '#FF7A00',
  graphic: '#9E632D',
  brandTealSoft: '#FFF0E1',
  // Teal state roles
  selected: '#C74E00',
  onSelected: '#FFFFFF',
  controlOn: '#CA540B',
  indicator: '#B44A0C',
  eyebrow: '#A1410C',
  iconWell: '#FFF7EF',
  iconWellInk: '#A1410C',
  positive: '#FFF0E1',
  positiveInk: '#A1410C',
  progress: '#CA540B',
  // Accent: orange. ForkThis!, the logotype, calorie data, alerts
  accent: '#FF7A00',
  accentButton: '#C74E00',
  onAccentButton: '#FFFFFF',
  accentSoft: '#FFF7EF',
  accentGraphic: '#CA540B',
  accentInk: '#B44A0C',
  onAccent: '#173259',
  // Badges and surfaces
  errorRed: '#EF4444',
  errorSoft: '#FFEEEE',
  badgeGold: '#DBAD73',
  // Metric graphics and their AA ink are registered separately.
  metricTeal: '#007A7A', // readable ink/line alias, not the bright brand swatch
  metricTealGraphic: '#00CFCF',
  metricTealSoft: '#E5F4F4',
  waterGraphic: '#1E88E5',
  water: '#1767B0',
  waterSoft: '#E9F4FF',
  heartSaved: '#FF7C7C',
  bentoProtein: '#EEF1F6',
  bentoCarbs: '#FCF0E0',
  bentoFat: '#FBE9DD',
  badgeApricot: '#FFF0E1',
  badgeApricotText: '#A1410C',
  missedDoseSurface: '#FFF1D7',
  // Text
  textPrimary: '#1B3A6B',
  textSecondary: '#4E5C72',
  textNeutral400: '#9CA3AF',
  textNeutral500: '#596378',
  textNeutral600: '#4B5563',
  textOnDark: '#FFFFFF',
  // Borders
  borderDefault: '#D5DDE8',
  borderDivider: '#E6EDF5',
  borderGoogle: '#DADCE0',
  googleLabel: '#3C4043',
  splashCanvas: '#FFFFFF',
  // Track logging tiles
  trackMealFill: '#FFF0E1',
  trackMealAccent: '#B44A0C',
  trackWaterFill: '#E9F4FF',
  trackWaterAccent: '#1E88E5',
  trackActivityFill: '#F0F3F8',
  trackActivityAccent: '#1B3A6B',
  trackMedicationFill: '#FFF0E1',
  trackMedicationAccent: '#1B3A6B',
  trackWeightFill: '#E9EDF5',
  trackWeightAccent: '#1B3A6B',
  // Status
  statusLow: '#EF4444',
  statusOk: '#1B3A6B',
  statusGood: '#526784',
  statusOver: '#E08A1E',
  // Ramps
  navy50: '#F0F3F8',
  navy100: '#E9EDF5',
  navy200: '#CBD3E1',
  navy300: '#93A3BC',
  navy400: '#526784',
  navy500: '#1B3A6B',
  navy600: '#173259',
  navy700: '#132B4C',
  navy800: '#102440',
  navy900: '#0D1C33',
  teal50: '#FFF7EF',
  teal100: '#FFF0E1',
  teal200: '#FFE2C9',
  teal300: '#FBC6A0',
  teal400: '#F7A569',
  teal500: '#FF7A00',
  teal600: '#CA540B',
  teal700: '#B44A0C',
  teal800: '#A1410C',
  teal900: '#72320C',
  orange50: '#FFF7EF',
  orange100: '#FFF0E1',
  orange200: '#FFE2C9',
  orange300: '#FBC6A0',
  orange400: '#F7A569',
  orange500: '#FF7A00',
  orange600: '#CA540B',
  orange700: '#B44A0C',
  orange800: '#A1410C',
  orange900: '#72320C',
} as const

export type ColorToken = keyof typeof COLORS

// ── Semantic text colours ────────────────────────────────────────────────
//
// 2026-09-24 (client): navy is the primary colour. Headings, links and the
// brand name are navy; orange left the text layer except accentInk, the one
// readable orange. The 2026-08-31 / 09-02 / 09-05 decisions to keep the vivid
// orange as a sub-AA action and heading colour are superseded: every style
// below now clears AA on the white and off-white grounds.
export const SEMANTIC = {
  primaryText: COLORS.primary, // 10.89:1 on #FBFBFB
  primaryHeading: COLORS.primary,
  accentText: COLORS.accentInk, // 4.93:1 on white
  errorText: COLORS.errorRed,
  accentOnDark: COLORS.accent, // 3.97:1 on primary — graphics and large text only
  tealOnDark: COLORS.tealAction, // 4.31:1 on primary, graphic only
  badgeGoldStrong: COLORS.badgeGold,
} as const

/**
 * Card elevation. A white card on the off-white ground is ~1.02:1, so the border
 * defines the edge and the shadow only adds depth behind it. Deliberately far
 * softer than Material elevation — the design language is flat, and anything
 * heavier reads as a floating dialog.
 */
export const SHADOWS = {
  card: '0 5px 18px 0 #141B3408',
  raised: '0 8px 24px 0 #141B341A',
  /**
   * The discovery card. `AppFoodCard` writes this inline rather than reaching
   * for `AppShadows`, so it is a third ported elevation and not an invention:
   * brandNavy at 8%, offset (0, 10), blur 22.
   */
  foodCard: '0 8px 24px 0 #1E2A3A0A',
  /** Web-only (2026-09-27, wave 1): the discovery card's hover lift. */
  cardHover: '0 16px 32px -6px #1E2A3A1F',
  /** Web-only (2026-09-27, wave 1): the floating ForkThis! button. */
  fab: '0 2px 6px 0 #141B341A, 0 12px 28px -4px #141B3429',
} as const

/** Every ForkThis text style tracks at -4.5% of its own size on web
 * (2026-09-15; the Dart's -3%, tightened — PARITY-V2 divergence 11). */
export const tracking = (fontSize: number): string =>
  `${Number((fontSize * -0.045).toFixed(4))}px`

const channel = (v: number): number => {
  const c = v / 255
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}

const luminance = (hex: string): number => {
  const n = parseInt(hex.replace('#', ''), 16)
  return (
    0.2126 * channel((n >> 16) & 255) +
    0.7152 * channel((n >> 8) & 255) +
    0.0722 * channel(n & 255)
  )
}

/** WCAG 2.1 contrast ratio between two `#RRGGBB` colours. */
export const contrast = (a: string, b: string): number => {
  const x = luminance(a)
  const y = luminance(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

export type TextStyleSpec = {
  size: number
  weight: 300 | 400 | 500 | 600 | 700 | 800
  lineHeight?: number
  color: ColorToken | keyof typeof SEMANTIC
}

/**
 * The Dart text styles, as ported. Nothing renders from this table; its
 * weights are the Dart's and predate the T41 weight ladder (2026-09-28),
 * which is what the web draws with — see TYPE_ROLES in theme/type.ts.
 */
export const TEXT = {
  heroHeading: { size: 40, weight: 700, lineHeight: 38, color: 'primaryHeading' },
  authHeading: { size: 36, weight: 700, lineHeight: 38, color: 'primaryHeading' },
  statusHeading: { size: 28, weight: 700, lineHeight: 38, color: 'textPrimary' },
  h2: { size: 24, weight: 800, lineHeight: 32, color: 'brandNavy' },
  brandName: { size: 22, weight: 700, lineHeight: 24, color: 'primaryText' },
  brandNameSmall: { size: 20, weight: 800, color: 'textPrimary' },
  h3: { size: 18, weight: 800, lineHeight: 24, color: 'brandNavy' },
  buttonBold: { size: 16, weight: 700, lineHeight: 22, color: 'textOnDark' },
  bodySecondary: { size: 15, weight: 300, lineHeight: 22, color: 'textSecondary' },
  body: { size: 14, weight: 300, lineHeight: 22, color: 'textPrimary' },
  button: { size: 14, weight: 400, lineHeight: 22, color: 'textOnDark' },
  label: { size: 14, weight: 500, lineHeight: 20, color: 'textPrimary' },
  labelSemibold: { size: 14, weight: 600, color: 'textPrimary' },
  link: { size: 14, weight: 600, color: 'primaryText' },
  footerLink: { size: 14, weight: 600, color: 'textSecondary' },
  bodySmall: { size: 13, weight: 300, lineHeight: 20, color: 'textPrimary' },
  caption: { size: 12, weight: 600, lineHeight: 16, color: 'textSecondary' },
  brandTagline: { size: 12, weight: 500, color: 'textSecondary' },
  overline: { size: 11, weight: 600, color: 'textNeutral600' },
} as const satisfies Record<string, TextStyleSpec>

export type TextStyleToken = keyof typeof TEXT
