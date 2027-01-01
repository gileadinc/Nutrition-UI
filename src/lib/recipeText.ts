/**
 * Tidy-ups for imported catalogue text, applied only where it is shown or copied. The stored data
 * is left as it is.
 */

/** Drop quote marks that wrap a whole name: ‘Cookie Dough’ → Cookie Dough. */
export function cleanTitle(title: string): string {
  const t = title.trim();
  const inner = /^['‘"“](.+)['’"”]$/.exec(t)?.[1];
  return inner && !/['‘"“”]/.test(inner) ? inner.trim() : t;
}

/**
 * Some imported descriptions are leftover scraps of the method ("pie filling into the center.").
 * One that starts mid-sentence or on a bracket is not shown.
 */
export function cleanDescription(text: string): string {
  const t = text.trim();
  return /^[a-z(),.;:]/.test(t) ? "" : t;
}
