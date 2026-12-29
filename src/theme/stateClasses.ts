/**
 * Selection and state classes (2026-09-25): navy acts, teal selects.
 * One home for these so a chip, a segment and a filter pill cannot drift
 * apart, and design-qa #10 can tell selection from action.
 */
export const SELECTED_CHIP = 'ft-chip whitespace-nowrap border-transparent bg-selected text-on-selected'
/** The plain unselected chip treatment. Several call sites add their own
 * `hover:` or use `text-text-secondary` instead — use this only where the
 * bare three classes already match. */
export const UNSELECTED_CHIP = 'ft-chip whitespace-nowrap border-border-default bg-white text-text-primary'
export const CONTROL_ON = 'bg-control-on'
export const CONTROL_ON_BORDER = 'border-control-on bg-control-on'
export const ICON_WELL = 'bg-icon-well text-icon-well-ink'
export const POSITIVE_BADGE = 'bg-positive text-positive-ink'

/**
 * Disabled navy action (client, 2026-09-25: the faded 40%-opacity button put
 * white on pale slate at ~2:1 and read as broken, not as "not yet"). A solid
 * soft-navy plate with secondary text instead: 5.08:1, clearly inactive next
 * to the 11.27:1 navy it replaces. Icons inside must use currentColor.
 */
export const PRIMARY_DISABLED =
  'disabled:cursor-not-allowed disabled:bg-primary-soft disabled:text-text-secondary'

/** Disabled outline action: neutral-500 on white (4.83:1), a quieter hairline. */
export const SECONDARY_DISABLED =
  'disabled:cursor-not-allowed disabled:border-border-divider disabled:text-text-neutral-500'
