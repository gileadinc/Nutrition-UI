/**
 * Type weight roles (2026-09-28, T41). The spec lives in the phase plan
 * (phases/INDEX.md, "Feature round 5"); the classes are `@utility` blocks in
 * tokens.css so they sit in plain className strings. This table is the one
 * place the role → weight mapping is written in TypeScript: tests and
 * design-qa read it, and type.test.ts fails if tokens.css drifts from it.
 *
 * Rules the roles encode:
 * - at most three weights in any one component;
 * - a parent heading is always heavier than its children;
 * - weight never signals state on its own (colour or a mark goes with it);
 * - Light only at 14px and up, on colours that pass AA. Anything smaller —
 *   times, portions, badges, captions — is `meta`, Regular.
 */
export const TYPE_ROLES = {
  /** ExtraLight copy in the supplied onboarding artwork and plan reveal. */
  extraLight: { className: 'type-extra-light', weight: 200 },
  /** Page and auth titles, display headlines (≥24px). Bold. */
  display: { className: 'type-display', weight: 700 },
  /** Hero figures: ring totals, the lead number on a screen. ExtraBold, one per area. */
  numeral: { className: 'type-numeral', weight: 800 },
  /** Section and card headings, a dish or recipe name on its own detail page. */
  sectionTitle: { className: 'type-section-title', weight: 600 },
  /** Names in a list or on a card: foods, log lines, settings rows. */
  itemTitle: { className: 'type-item-title', weight: 500 },
  /** A figure in a row or tile: "420 kcal", "1.2 L", "6/8". */
  rowFigure: { className: 'type-row-figure', weight: 600 },
  /** Primary buttons, selected tabs and chips, links that act. */
  button: { className: 'type-button', weight: 600 },
  /** Secondary and ghost buttons, unselected tabs and chips. */
  buttonSecondary: { className: 'type-button-secondary', weight: 500 },
  /** Overlines in caps with tracking ("TODAY", "ALSO TODAY"). */
  eyebrow: { className: 'type-eyebrow', weight: 600 },
  /** Reading copy, 14px and up: paragraphs, ForkThis!'s answers. */
  body: { className: 'type-body', weight: 300 },
  /** Subtitles and helper text at 14px and up, in a muted colour. */
  supporting: { className: 'type-supporting', weight: 300 },
  /** Units and "of goal" beside a big figure ("of 2,100 kcal"), 14px and up. */
  unit: { className: 'type-unit', weight: 300 },
  /** Captions and small print at 14px and under: times, portions, badges. */
  meta: { className: 'type-meta', weight: 400 },
} as const

export type TypeRole = keyof typeof TYPE_ROLES

/** Role → class, for className strings: `cn(TYPE.itemTitle, 'text-[0.9375rem]')`. */
export const TYPE = Object.fromEntries(
  Object.entries(TYPE_ROLES).map(([role, { className }]) => [role, className]),
) as { readonly [R in TypeRole]: (typeof TYPE_ROLES)[R]['className'] }

/** Every role class, for tailwind-merge and design-qa. */
export const TYPE_CLASSES = Object.values(TYPE_ROLES).map((r) => r.className)
